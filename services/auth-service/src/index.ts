import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, redis, eventBroker, requireAuth, AuthenticatedRequest } from 'shared';

const app = express();
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secure_banking_secret_key_1042';

app.use(helmet());
app.use(cors());
app.use(express.json());

// Helper to generate a unique card, account number, etc.
const generateAccountNumber = () => 'AC' + Math.floor(1000000000 + Math.random() * 9000000000);
const generateCardNumber = () => '4111' + Math.floor(100000000000 + Math.random() * 900000000000);

// Helper to check password strength
const isPasswordStrong = (pwd: string) => pwd.length >= 8 && /[A-Z]/.test(pwd) && /[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd);

// Endpoint: REGISTER
app.post('/register', async (req, res) => {
  const { fullName, email, username, phone, password } = req.body;

  if (!fullName || !email || !username || !phone || !password) {
    return res.status(400).json({ error: 'All registration fields are required' });
  }

  if (!isPasswordStrong(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long, contain an uppercase letter, a number, and a special character' });
  }

  try {
    // Check uniqueness
    const checkUser = await db.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2 OR phone = $3',
      [email, username, phone]
    );
    if (checkUser.rows.length > 0) {
      return res.status(400).json({ error: 'Email, Username, or Phone already registered' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user inside transaction
    const client = await db.getPool().connect();
    try {
      await client.query('BEGIN');
      
      const userRes = await client.query(
        'INSERT INTO users (full_name, email, username, phone, password_hash, role, status) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, full_name, email, username, phone, role, status',
        [fullName, email, username, phone, passwordHash, 'USER', 'ACTIVE']
      );
      
      const user = userRes.rows[0];
      const accNumber = generateAccountNumber();

      // Create dummy Account
      const accRes = await client.query(
        'INSERT INTO accounts (user_id, account_number, balance) VALUES ($1, $2, $3) RETURNING id, account_number, balance',
        [user.id, accNumber, 1000.00] // Initial balance seed
      );

      // Create dummy Wallet
      await client.query(
        'INSERT INTO wallets (user_id, balance) VALUES ($1, $2)',
        [user.id, 500.00] // Initial wallet balance
      );

      // Create dummy Card
      const cardNum = generateCardNumber();
      const cvvHash = await bcrypt.hash('123', salt);
      await client.query(
        'INSERT INTO cards (account_id, card_number, expiry_date, cvv_hash) VALUES ($1, $2, $3, $4)',
        [accRes.rows[0].id, cardNum, '12/28', cvvHash]
      );

      await client.query('COMMIT');

      // Audit Log
      await eventBroker.publish('audit-logs', {
        eventType: 'USER_REGISTRATION',
        userId: user.id,
        description: `User ${username} registered successfully. Account and wallet initialized.`,
        ipAddress: req.headers['x-ip-address'] || 'unknown',
        deviceFingerprint: req.headers['x-device-fingerprint'] || 'unknown',
        timestamp: new Date()
      });

      return res.status(201).json({
        message: 'Registration successful',
        user: {
          id: user.id,
          fullName: user.full_name,
          email: user.email,
          username: user.username,
          phone: user.phone,
          accountNumber: accNumber
        }
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'Internal server error during registration' });
  }
});

// Endpoint: LOGIN
app.post('/login', async (req, res) => {
  const { identifier, password } = req.body; // identifier can be email, username, or phone
  const deviceFingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';
  const ipAddress = (req.headers['x-ip-address'] as string) || '127.0.0.1';
  const country = (req.headers['x-country'] as string) || 'US';
  const city = (req.headers['x-city'] as string) || 'New York';

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Username/Email/Phone and Password are required' });
  }

  try {
    const userRes = await db.query(
      'SELECT * FROM users WHERE email = $1 OR username = $2 OR phone = $3',
      [identifier, identifier, identifier]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    const user = userRes.rows[0];

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ error: `Account is ${user.status}. Contact support.` });
    }

    // Verify Password
    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      // Increment failed login count in Redis (rate limit brute force check)
      const failKey = `fail-login:${user.id}`;
      const fails = await redis.incr(failKey);
      await redis.expire(failKey, 300); // 5 minutes window

      if (fails >= 5) {
        // Auto lock account
        await db.query('UPDATE users SET status = $1 WHERE id = $2', ['LOCKED', user.id]);
        await eventBroker.publish('security-events', {
          eventType: 'CREDENTIAL_STUFFING',
          userId: user.id,
          severity: 'CRITICAL',
          description: `Account auto-locked due to 5 consecutive failed logins.`,
          ipAddress,
          deviceFingerprint,
          timestamp: new Date()
        });
        return res.status(403).json({ error: 'Account has been locked due to excessive failed attempts.' });
      }

      await eventBroker.publish('security-events', {
        eventType: 'FAILED_LOGIN',
        userId: user.id,
        severity: 'MEDIUM',
        description: `Failed login attempt. Count: ${fails}`,
        ipAddress,
        deviceFingerprint,
        timestamp: new Date()
      });

      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    // Reset failed logins
    await redis.del(`fail-login:${user.id}`);

    // Call Fraud service internally for risk evaluation (represented as local call or pub-sub, here we perform inline simulation or mock API fetch)
    // For a cleaner modular system, we define the risk score evaluation
    const fraudPayload = {
      userId: user.id,
      deviceFingerprint,
      ipAddress,
      geoLocation: { country, city },
      userAgent: req.headers['user-agent'] || 'unknown',
    };

    // Publish event for tracking and send request to fraud evaluation
    // Since Fraud service is fully independent, we evaluate risk here (or call its API if online)
    // We will simulate a quick REST client request here (calling local fraud service running on 5004)
    let riskDecision = { riskScore: 10, loginRisk: 'LOW', action: 'ALLOW' };
    try {
      const response = await fetch(`${process.env.FRAUD_SERVICE_URL || 'http://localhost:5004'}/analyze-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fraudPayload),
      });
      if (response.ok) {
        riskDecision = await response.json();
      }
    } catch {
      console.warn('Fraud service offline, applying default LOW risk rules');
    }

    if (riskDecision.action === 'BLOCK') {
      await eventBroker.publish('security-events', {
        eventType: 'FRAUD_ATTEMPT',
        userId: user.id,
        severity: 'HIGH',
        description: `Login attempt blocked by AI Risk Engine. Score: ${riskDecision.riskScore}`,
        ipAddress,
        deviceFingerprint,
        timestamp: new Date()
      });
      return res.status(403).json({ error: 'Login blocked by security policies due to suspicious location/device.' });
    }

    // Generate OTP (Required for ALLOW with secondary check, or standard bank MFA flow)
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpKey = `otp:${user.id}`;
    await redis.set(otpKey, otp, 120); // Expires in 2 minutes

    // Store temp data
    const tempToken = jwt.sign(
      { id: user.id, username: user.username, role: user.role, deviceFingerprint },
      JWT_SECRET,
      { expiresIn: '5m' }
    );

    // Notify user of OTP (Simulated email/SMS via Event Broker)
    await eventBroker.publish('notification-otp', {
      userId: user.id,
      email: user.email,
      phone: user.phone,
      otp,
    });

    return res.json({
      otpRequired: true,
      tempSessionToken: tempToken,
      message: 'OTP sent to registered mobile/email.'
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error during login' });
  }
});

// Endpoint: VERIFY OTP
app.post('/verify-otp', async (req, res) => {
  const { otp, tempSessionToken } = req.body;

  if (!otp || !tempSessionToken) {
    return res.status(400).json({ error: 'OTP and temporary session token are required' });
  }

  try {
    const decoded = jwt.verify(tempSessionToken, JWT_SECRET) as {
      id: string;
      username: string;
      role: 'USER' | 'ADMIN' | 'SOC_ANALYST';
      deviceFingerprint: string;
    };

    const otpKey = `otp:${decoded.id}`;
    const storedOtp = await redis.get(otpKey);

    if (!storedOtp) {
      return res.status(400).json({ error: 'OTP expired or not found. Please login again.' });
    }

    if (storedOtp !== otp) {
      // Track abuse
      const retryKey = `otp-retry:${decoded.id}`;
      const retries = await redis.incr(retryKey);
      await redis.expire(retryKey, 120);

      if (retries >= 3) {
        await redis.del(otpKey);
        await eventBroker.publish('security-events', {
          eventType: 'OTP_ABUSE',
          userId: decoded.id,
          severity: 'HIGH',
          description: `Excessive OTP verification retries (3+). OTP revoked.`,
          ipAddress: req.headers['x-ip-address'] as string || 'unknown',
          deviceFingerprint: decoded.deviceFingerprint,
          timestamp: new Date()
        });
        return res.status(400).json({ error: 'Too many incorrect attempts. OTP revoked. Please request a new login.' });
      }

      return res.status(400).json({ error: 'Invalid OTP code. Please try again.' });
    }

    // OTP Valid! Delete OTP keys
    await redis.del(otpKey);
    await redis.del(`otp-retry:${decoded.id}`);

    // Generate Final JWT tokens
    const accessToken = jwt.sign(
      { id: decoded.id, username: decoded.username, role: decoded.role, deviceFingerprint: decoded.deviceFingerprint },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const refreshToken = jwt.sign(
      { id: decoded.id },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Save Active Session in Redis
    const sessionKey = `session:${decoded.id}:${decoded.deviceFingerprint}`;
    const sessionData = {
      userId: decoded.id,
      username: decoded.username,
      role: decoded.role,
      deviceFingerprint: decoded.deviceFingerprint,
      ipAddress: (req.headers['x-ip-address'] as string) || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'unknown',
      loginTime: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      geoLocation: {
        country: (req.headers['x-country'] as string) || 'US',
        city: (req.headers['x-city'] as string) || 'New York'
      }
    };
    
    await redis.set(sessionKey, JSON.stringify(sessionData), 86400); // 24 hours expiry

    // Audit logs
    await eventBroker.publish('audit-logs', {
      eventType: 'USER_LOGIN',
      userId: decoded.id,
      description: `User ${decoded.username} successfully logged in using device ${decoded.deviceFingerprint}.`,
      ipAddress: sessionData.ipAddress,
      deviceFingerprint: decoded.deviceFingerprint,
      timestamp: new Date()
    });

    return res.json({
      accessToken,
      refreshToken,
      user: {
        id: decoded.id,
        username: decoded.username,
        role: decoded.role,
      }
    });
  } catch (err) {
    return res.status(401).json({ error: 'Temporary session token is invalid or has expired' });
  }
});

// Endpoint: LOGOUT
app.post('/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const sessionKey = `session:${req.user.id}:${req.user.deviceFingerprint || 'unknown'}`;
    await redis.del(sessionKey);

    await eventBroker.publish('audit-logs', {
      eventType: 'USER_LOGOUT',
      userId: req.user.id,
      description: `User ${req.user.username} logged out.`,
      ipAddress: req.headers['x-ip-address'] as string || 'unknown',
      deviceFingerprint: req.user.deviceFingerprint || 'unknown',
      timestamp: new Date()
    });

    return res.json({ message: 'Logout successful' });
  } catch (error) {
    return res.status(500).json({ error: 'Internal server error during logout' });
  }
});

app.get('/session-check', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ status: 'ACTIVE', user: req.user });
});

// Start service
const start = async () => {
  await redis.connect();
  await eventBroker.initialize();
  app.listen(PORT, () => {
    console.log(`[AuthService] Listening on port ${PORT}`);
  });
};

start();
