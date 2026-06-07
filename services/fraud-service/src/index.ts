import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, redis, eventBroker } from 'shared';

const app = express();
const PORT = process.env.PORT || 5004;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Blacklisted IPs / VPN simulation
const VPN_BLACK_LIST = ['198.51.100.2', '203.0.113.5', '192.0.2.55'];
const SUSPICIOUS_COUNTRIES = ['KP', 'SY', 'IR'];

// Endpoint: AI Login Risk Analysis
app.post('/analyze-login', async (req, res) => {
  const { userId, deviceFingerprint, ipAddress, geoLocation } = req.body;
  
  let riskScore = 0;
  const reasons: string[] = [];

  try {
    // 1. VPN / Suspect IP Check
    if (VPN_BLACK_LIST.includes(ipAddress)) {
      riskScore += 40;
      reasons.push('Login source matches classified VPN/Proxy nodes.');
    }

    // 2. Blacklisted Country Check
    if (geoLocation && SUSPICIOUS_COUNTRIES.includes(geoLocation.country)) {
      riskScore += 50;
      reasons.push(`Suspicious login request origin: ${geoLocation.country}`);
    }

    // 3. Device Anomaly Check: Has this user logged in from this device before?
    if (userId && deviceFingerprint) {
      // Query Postgres login history (from audit logs in Mongo, or session cache in Redis)
      // For fast evaluation, we check user's session cache keys in Redis
      const cachedSessionPattern = `session:${userId}:*`;
      const client = redis.getClient();
      // Scan keys
      const keys = await client.keys(cachedSessionPattern);
      const isNewDevice = !keys.some(k => k.endsWith(deviceFingerprint));
      
      if (isNewDevice && keys.length > 0) {
        riskScore += 25;
        reasons.push('New device footprint detected for user session.');
      }
    }

    // 4. Impossible Travel Check (mock comparison with last session)
    const travelKey = `last-geo:${userId}`;
    const lastGeoRaw = await redis.get(travelKey);
    if (lastGeoRaw && geoLocation) {
      const lastGeo = JSON.parse(lastGeoRaw);
      if (lastGeo.country !== geoLocation.country || lastGeo.city !== geoLocation.city) {
        // Compute simple velocity or flag country jumps
        riskScore += 45;
        reasons.push(`Impossible travel detected. Last location: ${lastGeo.city}, ${lastGeo.country}. Current: ${geoLocation.city}, ${geoLocation.country}.`);
      }
    }

    // Cache current location for impossible travel
    if (userId && geoLocation) {
      await redis.set(travelKey, JSON.stringify(geoLocation), 86400); // cache for 1 day
    }

    // Cap risk
    riskScore = Math.min(riskScore, 100);
    
    let loginRisk = 'LOW';
    let action = 'ALLOW';

    if (riskScore >= 70) {
      loginRisk = 'HIGH';
      action = 'BLOCK';
    } else if (riskScore >= 30) {
      loginRisk = 'MEDIUM';
      action = 'REQUIRE_OTP';
    }

    return res.json({
      riskScore,
      loginRisk,
      action,
      reason: reasons.join(' ') || 'Normal login signature verified.'
    });
  } catch (error) {
    console.error('Login analysis error:', error);
    return res.json({ riskScore: 15, loginRisk: 'LOW', action: 'ALLOW', reason: 'Analysis fallback applied.' });
  }
});

// Endpoint: AI Transaction Fraud Analysis
app.post('/analyze-transaction', async (req, res) => {
  const { userId, senderAccount, receiverAccount, amount, deviceFingerprint, ipAddress, geoLocation } = req.body;

  let riskScore = 10; // Base score
  const reasons: string[] = [];

  try {
    // 1. Transaction Velocity check: limit frequency within 60s
    const velocityKey = `tx-velocity:${userId}`;
    const count = await redis.incr(velocityKey);
    await redis.expire(velocityKey, 60);

    if (count > 3) {
      riskScore += 35;
      reasons.push('High frequency velocity burst: Multiple transfers within 60s.');
    }

    // 2. Behavioral Check: Is the transfer amount abnormally high for this account?
    const avgRes = await db.query(
      'SELECT AVG(amount) as avg_tx, MAX(amount) as max_tx FROM transactions WHERE sender_account = $1',
      [senderAccount]
    );
    const avgTx = Number(avgRes.rows[0]?.avg_tx || 100);
    
    if (amount > avgTx * 5) {
      riskScore += 30;
      reasons.push(`Transfer amount ($${amount}) deviates significantly from historical average ($${avgTx.toFixed(2)}).`);
    }

    // 3. Network and Device Anomaly
    if (VPN_BLACK_LIST.includes(ipAddress)) {
      riskScore += 25;
      reasons.push('Initiator IP matches suspicious proxy/VPN hosting ranges.');
    }

    // 4. Beneficiary Trust Assessment
    const beneficiaryRes = await db.query(
      'SELECT trust_score FROM beneficiaries WHERE user_id = $1 AND beneficiary_account_number = $2',
      [userId, receiverAccount]
    );
    
    if (beneficiaryRes.rows.length === 0) {
      riskScore += 20;
      reasons.push('Beneficiary is not in user list (new receiver account).');
    } else {
      const trustScore = beneficiaryRes.rows[0].trust_score;
      if (trustScore < 60) {
        riskScore += 25;
        reasons.push(`Receiver account matches beneficiary with low trust rating (${trustScore}).`);
      }
    }

    // 5. Geo and Impossible Travel
    const geoKey = `last-geo:${userId}`;
    const lastGeoRaw = await redis.get(geoKey);
    if (lastGeoRaw && geoLocation) {
      const lastGeo = JSON.parse(lastGeoRaw);
      if (lastGeo.country !== geoLocation.country) {
        riskScore += 40;
        reasons.push(`Impossible geographical travel: Sender IP location mismatch.`);
      }
    }

    riskScore = Math.min(riskScore, 100);

    let threatLevel = 'LOW';
    let decision = 'APPROVE';

    if (riskScore >= 80) {
      threatLevel = 'HIGH';
      decision = 'LOCK_ACCOUNT';
    } else if (riskScore >= 60) {
      threatLevel = 'HIGH';
      decision = 'BLOCK';
    } else if (riskScore >= 35) {
      threatLevel = 'MEDIUM';
      decision = 'OTP_VERIFY';
    }

    return res.json({
      riskScore,
      threatLevel,
      decision,
      reason: reasons.join(' ') || 'Transaction patterns validated. Risk acceptable.'
    });
  } catch (error) {
    console.error('Transaction analysis error:', error);
    return res.json({ riskScore: 10, threatLevel: 'LOW', decision: 'APPROVE', reason: 'Analysis fallback applied.' });
  }
});

// Start service
const start = async () => {
  await redis.connect();
  app.listen(PORT, () => {
    console.log(`[FraudService] Listening on port ${PORT}`);
  });
};

start();
