import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, requireAuth, AuthenticatedRequest, eventBroker } from 'shared';

const app = express();
const PORT = process.env.PORT || 5002;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Endpoint: Fetch dashboard metrics for authenticated user
app.get('/dashboard-data', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  try {
    // 1. Fetch Account Details
    const accRes = await db.query(
      'SELECT id, account_number, balance, currency, status FROM accounts WHERE user_id = $1',
      [req.user.id]
    );
    if (accRes.rows.length === 0) {
      return res.status(404).json({ error: 'No banking account associated with user' });
    }
    const account = accRes.rows[0];

    // 2. Fetch Wallet Details
    const walletRes = await db.query(
      'SELECT id, balance, status FROM wallets WHERE user_id = $1',
      [req.user.id]
    );
    const wallet = walletRes.rows[0] || { balance: 0.00, status: 'INACTIVE' };

    // 3. Fetch Cards
    const cardsRes = await db.query(
      'SELECT id, card_number, expiry_date, status, card_limit FROM cards WHERE account_id = $1',
      [account.id]
    );
    const cards = cardsRes.rows.map(c => ({
      id: c.id,
      cardNumber: `**** **** **** ${c.card_number.slice(-4)}`,
      expiryDate: c.expiry_date,
      status: c.status,
      cardLimit: c.card_limit
    }));

    // 4. Fetch Transaction History (sender or receiver)
    const txRes = await db.query(
      `SELECT id, sender_account, receiver_account, amount, description, status, risk_score, threat_level, created_at 
       FROM transactions 
       WHERE sender_account = $1 OR receiver_account = $1 
       ORDER BY created_at DESC LIMIT 10`,
      [account.account_number]
    );
    const transactions = txRes.rows;

    // 5. Fetch Security Profile (simulate mock score based on recent history)
    // In a real system, we'd pull this from fraud-service
    const riskScoreRes = await db.query(
      'SELECT AVG(risk_score) as avg_risk FROM transactions WHERE sender_account = $1',
      [account.account_number]
    );
    const avgRisk = Math.min(Math.round(Number(riskScoreRes.rows[0]?.avg_risk || 10)), 100);

    return res.json({
      account: {
        accountNumber: account.account_number,
        ifscCode: account.ifsc_code || 'SGNB0001042',
        balance: Number(account.balance),
        currency: account.currency,
        status: account.status
      },
      wallet: {
        balance: Number(wallet.balance),
        status: wallet.status
      },
      cards,
      transactions,
      securityProfile: {
        currentRiskScore: avgRisk,
        accountStatus: req.user.status,
        deviceFingerprint: req.user.deviceFingerprint
      }
    });
  } catch (error) {
    console.error('Failed to fetch dashboard data:', error);
    return res.status(500).json({ error: 'Internal server error while loading dashboard' });
  }
});

// Endpoint: Fetch Beneficiaries
app.get('/beneficiaries', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const benRes = await db.query(
      'SELECT id, beneficiary_account_number, name, trust_score FROM beneficiaries WHERE user_id = $1',
      [req.user.id]
    );
    return res.json(benRes.rows);
  } catch (error) {
    return res.status(500).json({ error: 'Internal server error fetching beneficiaries' });
  }
});

// Endpoint: Add Beneficiary
app.post('/add-beneficiary', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  const { name, accountNumber } = req.body;

  if (!name || !accountNumber) {
    return res.status(400).json({ error: 'Name and Account Number are required' });
  }

  try {
    // Verify receiver account exists
    const checkAcc = await db.query('SELECT id FROM accounts WHERE account_number = $1', [accountNumber]);
    if (checkAcc.rows.length === 0) {
      return res.status(404).json({ error: 'Receiver bank account number does not exist' });
    }

    // Insert beneficiary
    const insertRes = await db.query(
      `INSERT INTO beneficiaries (user_id, beneficiary_account_number, name, trust_score) 
       VALUES ($1, $2, $3, $4) 
       ON CONFLICT (user_id, beneficiary_account_number) DO UPDATE SET name = $3 
       RETURNING *`,
      [req.user.id, accountNumber, name, 95] // Default high trust for newly added
    );

    // Audit log
    await eventBroker.publish('audit-logs', {
      eventType: 'BENEFICIARY_ADDED',
      userId: req.user.id,
      description: `Beneficiary ${name} (${accountNumber}) added to user list.`,
      ipAddress: req.headers['x-ip-address'] as string || 'unknown',
      deviceFingerprint: req.user.deviceFingerprint || 'unknown',
      timestamp: new Date()
    });

    return res.status(201).json(insertRes.rows[0]);
  } catch (error) {
    console.error('Add beneficiary error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Endpoint: Toggle Card Lock Status
app.post('/card/status', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  const { cardId, status } = req.body; // status: 'ACTIVE', 'BLOCKED', 'FROZEN'

  if (!cardId || !['ACTIVE', 'BLOCKED', 'FROZEN'].includes(status)) {
    return res.status(400).json({ error: 'Card ID and valid status are required' });
  }

  try {
    // Ensure card belongs to user
    const checkCard = await db.query(
      `SELECT c.id FROM cards c 
       JOIN accounts a ON c.account_id = a.id 
       WHERE c.id = $1 AND a.user_id = $2`,
      [cardId, req.user.id]
    );

    if (checkCard.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    await db.query('UPDATE cards SET status = $1 WHERE id = $2', [status, cardId]);

    // Audit Log
    await eventBroker.publish('audit-logs', {
      eventType: 'CARD_STATUS_CHANGE',
      userId: req.user.id,
      description: `Card status updated to ${status}.`,
      ipAddress: req.headers['x-ip-address'] as string || 'unknown',
      deviceFingerprint: req.user.deviceFingerprint || 'unknown',
      timestamp: new Date()
    });

    return res.json({ message: `Card status updated to ${status} successfully` });
  } catch (error) {
    return res.status(500).json({ error: 'Internal server error changing card status' });
  }
});

// Start service
const start = async () => {
  await eventBroker.initialize();
  app.listen(PORT, () => {
    console.log(`[BankingService] Listening on port ${PORT}`);
  });
};

start();
