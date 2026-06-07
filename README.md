# Aegis Bank: Enterprise AI-Powered Secure Banking Platform

Aegis Bank is a production-grade simulated fintech banking ecosystem demonstrating modern microservices architecture, real-time cyber security threat monitoring, and AI-driven transaction fraud detection.

---

## Technical Stack & Architecture

### Microservices Directory & Port Mappings
- **Gateway Service** (`:5000`): Single access gate routing requests, applying security filters (XSS & SQL Injection middleware), rate limits, and extracting device fingerprint bindings.
- **Auth Service** (`:5001`): User registration, passwords hashing (bcrypt), temporary session generation, and active Redis session binding.
- **Banking Service** (`:5002`): Savings account balances, cards state locking, and recipient beneficiary lists.
- **Transaction Service** (`:5003`): Balance ledgers, limits validation, and debit/credit execution. Interacts with the Fraud Service prior to settlement.
- **Fraud Service** (`:5004`): Cognitive AI Risk Engine assessing impossible travel jumps, network proxy flags, velocity spikes, and amount anomalies.
- **Notification Service** (`:5005`): Simulated OTP SMS & transaction notification log console.
- **Logging Service** (`:5006`): Audit logs and threat indicators repository in MongoDB.
- **Analytics Service** (`:5007`): Socket.IO events pipeline server streaming live transaction metrics and threat flags.
- **Admin Service** (`:5008`): Critical operations endpoint for account locks and ledger remediation (funds reversals).
- **Next.js Client** (`:3000`): Dark glassmorphic customer dashboard, transfer screens, and a live Security Operations Center (SOC) dashboard.

### Databases & Cache
- **PostgreSQL**: Stores relational accounts, users, wallets, cards, and transaction records.
- **MongoDB**: Audit logs, security incidents, and threat analytics datastore.
- **Redis**: Rate limiting counts, OTP challenge values (2 min expiry), and active session state records.

---

## Local Execution Instructions

### Prerequisites
- Install **Node.js (v20+)**
- Install **Docker & Docker Compose** (highly recommended)

### Quick Start with Docker
To orchestrate the entire platform (databases + microservices + frontend) in one command:
```bash
cd docker
docker-compose up --build
```
Once initialized, access these endpoints:
- Customer UI Dashboard: [http://localhost:3000](http://localhost:3000)
- Security Operations Center (SOC): [http://localhost:3000/admin](http://localhost:3000/admin)
- Kibana Dashboard: [http://localhost:5601](http://localhost:5601)

### Manual Local Development Setup
If you want to run the microservices locally outside of Docker containers:

1. **Start Database Stores**:
   Make sure standard local instances of PostgreSQL (running on `5432`), MongoDB (running on `27017`), and Redis (running on `6379`) are running. Seed PostgreSQL using the SQL commands inside [docker/init.sql](file:///C:/Users/STAR/.gemini/antigravity/scratch/secure-banking-platform/docker/init.sql).

2. **Install all dependencies**:
   ```bash
   npm run install-all
   ```

3. **Compile the Shared Library**:
   ```bash
   npm run build --workspace=services/shared
   ```

4. **Launch all services**:
   ```bash
   npm run dev:all
   ```

---

## Simulating Security Scenarios

### Scenario A: Brute Force Password Lockout
1. Attempt to login as any registered customer with an incorrect password 5 times.
2. The `Auth Service` registers failed logins in Redis. On the 5th attempt, the user's status is set to `LOCKED` in PostgreSQL.
3. Open the **Admin SOC Dashboard** (`/admin`); you will see a `CREDENTIAL_STUFFING` threat event stream onto the screen with a `CRITICAL` severity tag.

### Scenario B: Impossible Travel Geo Anomaly
1. Log in to a customer account. The system flags the geo-location of your IP address (defaulting to country: US).
2. Attempt a transaction or a secondary login passing a request header `x-country: IN` (simulating a sudden geographical leap).
3. The `Fraud Service` calculates an impossible travel anomaly score, adding `45` points to the risk score.
4. The system challenges you with a secondary OTP validation code modal instead of clearing the transfer immediately.

### Scenario C: Admin Transaction Reversal
1. Execute a successful transfer of `$50.00` to Alice from your dashboard.
2. Go to the **Admin SOC Dashboard** and locate the transfer in the **Financial Remediation** panel.
3. Click **Reverse**. The `Admin Service` starts a database transaction, credits the sender, debits Alice's account, and updates the transaction description to include `(REVERSED BY ADMIN)`.
