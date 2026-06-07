import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { eventBroker } from 'shared';

const app = express();
const PORT = process.env.PORT || 5005;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Consume notification topics
const initConsumers = async () => {
  await eventBroker.initialize();

  // OTP Consumer
  await eventBroker.subscribe('notification-otp', async (data) => {
    const { userId, email, phone, otp, purpose, amount } = data;
    console.log('\n==================================================');
    console.log('🚨 SECURITY VERIFICATION CODE GENERATED');
    console.log(`User ID: ${userId}`);
    if (email) console.log(`To Email: ${email}`);
    if (phone) console.log(`To Phone: ${phone}`);
    console.log(`Purpose: ${purpose || 'MFA Login Verification'}`);
    if (amount) console.log(`Amount: $${amount}`);
    console.log(`👉 OTP CODE: ${otp} (Expires in 2 minutes)`);
    console.log('==================================================\n');
  });

  // Security Alert Notifications
  await eventBroker.subscribe('notification-alerts', async (data) => {
    const { userId, receiverUserId, eventType, amount, txId } = data;
    console.log('\n==================================================');
    console.log('🚨 ALERT NOTIFICATION SENT');
    console.log(`User ID: ${userId}`);
    console.log(`Alert Type: ${eventType}`);
    if (amount) console.log(`Amount: $${amount}`);
    if (txId) console.log(`Transaction ID: ${txId}`);
    if (receiverUserId) console.log(`Recipient User ID: ${receiverUserId}`);
    console.log('==================================================\n');
  });
};

const start = async () => {
  await initConsumers();
  app.listen(PORT, () => {
    console.log(`[NotificationService] Listening on port ${PORT}`);
  });
};

start();
