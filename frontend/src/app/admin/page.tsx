"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  ShieldAlert, Activity, Server, Users, ArrowDownUp, AlertOctagon, 
  Play, Lock, Unlock, RefreshCcw, LogOut, Terminal, CheckCircle2, Shield
} from "lucide-react";
import { io, Socket } from "socket.io-client";

interface ThreatLog {
  eventType: string;
  userId?: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  ipAddress: string;
  deviceFingerprint: string;
  timestamp: string;
}

interface TxLog {
  senderAccount: string;
  receiverAccount: string;
  amount: number;
  riskScore: number;
  threatLevel: string;
  timestamp: string;
}

interface UserLog {
  id: string;
  full_name: string;
  username: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  balance: number;
  account_number: string;
}

export default function AdminPage() {
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [authError, setAuthError] = useState("");
  
  // Real-time states
  const [metrics, setMetrics] = useState({
    totalTransactionsProcessed: 0,
    totalTransactionVolume: 0,
    blockedThreatsCount: 0,
    activeSessionsCount: 0
  });

  const [threatsFeed, setThreatsFeed] = useState<ThreatLog[]>([]);
  const [txFeed, setTxFeed] = useState<TxLog[]>([]);
  const [usersList, setUsersList] = useState<UserLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [notification, setNotification] = useState("");

  const socketRef = useRef<Socket | null>(null);

  // Check existing token on load
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    const token = localStorage.getItem("accessToken");
    if (userStr && token) {
      const user = JSON.parse(userStr);
      if (user.role === "ADMIN" || user.role === "SOC_ANALYST") {
        setIsAdminAuth(true);
        loadAdminWorkspace(token);
      }
    }
  }, []);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-fingerprint": "ADMIN-NODE-1042"
        },
        body: JSON.stringify({ identifier: adminUsername, password: adminPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed");
        return;
      }

      // If OTP required (as is standard)
      if (data.otpRequired) {
        // For admin bypass or simulation, we directly fetch OTP from node console, 
        // but let's complete the challenge: we ask for OTP on screen.
        sessionStorage.setItem("tempSessionToken", data.tempSessionToken);
        const code = prompt("Enter 2FA Admin Passcode printed in Notification service logs:");
        if (!code) return;

        const otpRes = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-device-fingerprint": "ADMIN-NODE-1042" },
          body: JSON.stringify({ otp: code, tempSessionToken: data.tempSessionToken })
        });
        const otpData = await otpRes.json();
        if (!otpRes.ok) {
          setAuthError(otpData.error || "OTP Verification Failed");
          return;
        }

        if (otpData.user.role !== "ADMIN" && otpData.user.role !== "SOC_ANALYST") {
          setAuthError("Unauthorized role. Admins/SOC Analysts only.");
          return;
        }

        localStorage.setItem("accessToken", otpData.accessToken);
        localStorage.setItem("user", JSON.stringify(otpData.user));
        setIsAdminAuth(true);
        loadAdminWorkspace(otpData.accessToken);
      }
    } catch {
      setAuthError("Connection refused by auth gateway.");
    }
  };

  const loadAdminWorkspace = (token: string) => {
    // 1. Fetch historical data from DB routes
    fetchUsers(token);
    fetchHistories(token);
    
    // 2. Connect Socket.IO for live streams
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5007";
    socketRef.current = io(socketUrl);

    socketRef.current.on("connect", () => {
      console.log("[SOC Dashboard] Stream socket established.");
    });

    socketRef.current.on("metrics-update", (data) => {
      setMetrics(data);
    });

    socketRef.current.on("live-transaction-feed", (data: TxLog) => {
      setTxFeed(prev => [data, ...prev].slice(0, 50));
    });

    socketRef.current.on("live-threat-feed", (data: ThreatLog) => {
      setThreatsFeed(prev => [data, ...prev].slice(0, 50));
    });
  };

  const fetchUsers = async (token: string) => {
    try {
      const res = await fetch("/api/admin/users", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json();
        setUsersList(list);
      }
    } catch {}
  };

  const fetchHistories = async (token: string) => {
    try {
      // Pull history lists from logging service
      const resAudit = await fetch("/api/logging/audit-logs", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (resAudit.ok) {
        const audit = await resAudit.json();
        setAuditLogs(audit);
      }

      const resThreat = await fetch("/api/logging/threat-events", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (resThreat.ok) {
        const threats = await resThreat.json();
        setThreatsFeed(threats);
      }
    } catch {}
  };

  const handleFreezeUser = async (userId: string, currentStatus: string) => {
    const token = localStorage.getItem("accessToken");
    if (!token) return;
    const nextStatus = currentStatus === "ACTIVE" ? "LOCKED" : "ACTIVE";

    try {
      const res = await fetch(`/api/admin/users/${userId}/freeze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        showNotification(`User status changed to ${nextStatus}.`);
        fetchUsers(token);
      }
    } catch {}
  };

  const handleReverseTx = async (txId: string) => {
    const token = localStorage.getItem("accessToken");
    if (!token) return;

    try {
      const res = await fetch(`/api/admin/transactions/${txId}/reverse`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        showNotification("Transaction reversed successfully. Funds refunded.");
        fetchUsers(token);
        fetchHistories(token);
      } else {
        alert(data.error || "Failed to reverse transaction.");
      }
    } catch {}
  };

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 3000);
  };

  const handleAdminLogout = () => {
    if (socketRef.current) socketRef.current.disconnect();
    localStorage.clear();
    setIsAdminAuth(false);
  };

  // Render Login panel if not authenticated
  if (!isAdminAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative">
        <div className="absolute top-[20%] left-[20%] w-[350px] h-[350px] rounded-full bg-neonPurple/5 blur-[90px]" />
        
        <div className="glass-panel w-full max-w-md p-8 rounded-2xl relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neonPurple to-neonRed" />

          <div className="flex flex-col items-center mb-8">
            <Shield className="w-10 h-10 text-neonPurple mb-3 animate-pulse" />
            <h2 className="text-2xl font-black text-white uppercase tracking-wider">Aegis SOC Portal</h2>
            <p className="text-gray-500 text-xs mt-1">SOC Operation Center Gatekeeper</p>
          </div>

          {authError && (
            <div className="bg-neonRed/10 border border-neonRed/30 text-neonRed text-xs p-3 rounded-lg mb-6 text-center">
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Admin Identity</label>
              <input
                type="text"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="admin"
                className="w-full bg-gray-950 border border-borderGray rounded-lg py-2.5 px-4 text-white text-sm focus:outline-none focus:border-neonPurple"
              />
            </div>

            <div>
              <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Keyphrase (Password)</label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-gray-950 border border-borderGray rounded-lg py-2.5 px-4 text-white text-sm focus:outline-none focus:border-neonPurple"
              />
            </div>

            <button type="submit" className="w-full bg-gradient-to-r from-neonPurple to-neonRed text-white font-bold py-3 px-4 rounded-lg tracking-wider hover:shadow-lg hover:shadow-red-500/15 transition-all mt-4 uppercase text-xs">
              Authenticate Operations Node
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090E] text-gray-200 flex flex-col font-sans">
      
      {/* Top SOC Alert banner */}
      {notification && (
        <div className="bg-neonGreen text-black text-xs font-bold py-2.5 px-6 flex items-center gap-2 justify-center transition-all sticky top-0 z-50">
          <CheckCircle2 className="w-4 h-4" /> {notification}
        </div>
      )}

      {/* Admin Top Navbar */}
      <header className="glass-panel py-4 px-8 flex justify-between items-center border-b border-borderGray/50 z-40">
        <div className="flex items-center gap-3">
          <Server className="w-6 h-6 text-neonPurple" />
          <span className="font-black text-sm uppercase tracking-widest bg-gradient-to-r from-neonPurple to-neonRed bg-clip-text text-transparent">
            Aegis Security Operations Center (SOC)
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => loadAdminWorkspace(localStorage.getItem("accessToken") || "")}
            className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white transition-all"
            title="Refresh Ledger"
          >
            <RefreshCcw className="w-4 h-4" />
          </button>
          <button 
            onClick={handleAdminLogout}
            className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-neonRed transition-all"
            title="Disconnect Node"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Grid Dashboard */}
      <main className="flex-grow p-6 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
        
        {/* SOC KPIs Row */}
        <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="glass-panel p-5 rounded-xl border-l-4 border-l-neonCyan">
            <div className="flex justify-between items-center text-gray-500 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider">Total Transactions</span>
              <ArrowDownUp className="w-4 h-4 text-neonCyan" />
            </div>
            <div className="text-2xl font-black text-white font-mono">{metrics.totalTransactionsProcessed}</div>
            <div className="text-[9px] text-gray-600 mt-1 font-semibold">Ledger Commit Count</div>
          </div>

          <div className="glass-panel p-5 rounded-xl border-l-4 border-l-neonGreen">
            <div className="flex justify-between items-center text-gray-500 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider">Total Volume ($)</span>
              <Activity className="w-4 h-4 text-neonGreen" />
            </div>
            <div className="text-2xl font-black text-white font-mono">${metrics.totalTransactionVolume.toFixed(2)}</div>
            <div className="text-[9px] text-gray-600 mt-1 font-semibold">Processed Cash reserves</div>
          </div>

          <div className="glass-panel p-5 rounded-xl border-l-4 border-l-neonRed">
            <div className="flex justify-between items-center text-gray-500 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider">Blocked Threat Alarms</span>
              <ShieldAlert className="w-4 h-4 text-neonRed" />
            </div>
            <div className="text-2xl font-black text-white font-mono">{metrics.blockedThreatsCount}</div>
            <div className="text-[9px] text-gray-600 mt-1 font-semibold">AI Risk Blocked actions</div>
          </div>

          <div className="glass-panel p-5 rounded-xl border-l-4 border-l-neonPurple">
            <div className="flex justify-between items-center text-gray-500 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider">Active User Sessions</span>
              <Users className="w-4 h-4 text-neonPurple" />
            </div>
            <div className="text-2xl font-black text-white font-mono">{metrics.activeSessionsCount}</div>
            <div className="text-[9px] text-gray-600 mt-1 font-semibold">Active token channels</div>
          </div>
        </section>

        {/* Live Event Feeds Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Live Cybersecurity Threat Logs */}
          <div className="glass-panel p-6 rounded-xl flex flex-col h-[400px]">
            <h3 className="font-black text-xs uppercase text-white mb-4 tracking-wider flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-neonRed animate-pulse" /> Cyber-Attack Alarms (Live MongoDB Stream)
            </h3>
            
            <div className="flex-grow overflow-y-auto space-y-3 pr-2 scrollbar-thin">
              {threatsFeed.length === 0 ? (
                <div className="text-center py-16 text-xs text-gray-600">No active cyber security threats scanned.</div>
              ) : (
                threatsFeed.map((threat, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-red-950/20 border border-neonRed/20 flex gap-3 text-xs">
                    <div className="p-1.5 bg-neonRed/10 rounded h-fit">
                      <Terminal className="w-4 h-4 text-neonRed" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white uppercase">{threat.eventType}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded font-black bg-neonRed/10 text-neonRed">
                          {threat.severity}
                        </span>
                      </div>
                      <p className="text-gray-400">{threat.description}</p>
                      <div className="text-[10px] text-gray-600 font-mono">
                        IP: {threat.ipAddress} | FP: {threat.deviceFingerprint?.slice(0, 12)}... | {new Date(threat.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Live Transaction Ledger Feeds */}
          <div className="glass-panel p-6 rounded-xl flex flex-col h-[400px]">
            <h3 className="font-black text-xs uppercase text-white mb-4 tracking-wider flex items-center gap-2">
              <Activity className="w-5 h-5 text-neonCyan" /> Live Transaction Stream
            </h3>
            
            <div className="flex-grow overflow-y-auto space-y-3 pr-2 scrollbar-thin">
              {txFeed.length === 0 ? (
                <div className="text-center py-16 text-xs text-gray-600">Waiting for live ledger transaction streams...</div>
              ) : (
                txFeed.map((tx, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-gray-950/50 border border-borderGray flex justify-between items-center text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-white">
                        {tx.senderAccount} &rarr; {tx.receiverAccount}
                      </div>
                      <div className="text-[10px] text-gray-600 font-mono">
                        Verified at: {new Date(tx.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className="font-bold text-neonGreen font-mono">${tx.amount.toFixed(2)}</div>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                        tx.riskScore > 50 ? "bg-neonRed/10 text-neonRed" : "bg-neonCyan/10 text-neonCyan"
                      }`}>
                        AI Risk: {tx.riskScore}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </section>

        {/* User Status Freezing Panel */}
        <section className="glass-panel p-6 rounded-xl">
          <h3 className="font-black text-xs uppercase text-white mb-6 tracking-wider flex items-center gap-2">
            <Users className="w-5 h-5 text-neonPurple" /> Customer Ledger Status Controls
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-borderGray text-gray-500 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4 font-mono">Account Number</th>
                  <th className="py-3 px-4">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderGray/50">
                {usersList.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-950/20">
                    <td className="py-3.5 px-4 font-semibold text-white">{user.full_name}</td>
                    <td className="py-3.5 px-4 text-gray-400">@{user.username}</td>
                    <td className="py-3.5 px-4 font-mono text-gray-300">{user.account_number || "NO_LEDGER"}</td>
                    <td className="py-3.5 px-4 font-mono text-neonGreen font-semibold">
                      ${user.balance !== null ? Number(user.balance).toFixed(2) : "0.00"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-[10px] px-2 py-0.5 rounded font-black uppercase ${
                        user.status === "ACTIVE" 
                          ? "bg-neonGreen/10 text-neonGreen border border-neonGreen/20" 
                          : "bg-neonRed/10 text-neonRed border border-neonRed/20"
                      }`}>
                        {user.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {user.role !== "ADMIN" && (
                        <button
                          onClick={() => handleFreezeUser(user.id, user.status)}
                          className={`p-1.5 rounded transition-all ${
                            user.status === "ACTIVE" 
                              ? "text-neonRed hover:bg-neonRed/10" 
                              : "text-neonGreen hover:bg-neonGreen/10"
                          }`}
                          title={user.status === "ACTIVE" ? "Freeze Wallet" : "Unfreeze Wallet"}
                        >
                          {user.status === "ACTIVE" ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Transaction History & Reversals Panel */}
        <section className="glass-panel p-6 rounded-xl">
          <h3 className="font-black text-xs uppercase text-white mb-6 tracking-wider flex items-center gap-2">
            <ArrowDownUp className="w-5 h-5 text-neonCyan" /> Financial Remediation (Transaction Reversals)
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-borderGray text-gray-500 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4 font-mono">Tx ID</th>
                  <th className="py-3 px-4">Sender</th>
                  <th className="py-3 px-4">Receiver</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Risk</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderGray/50">
                {auditLogs
                  .filter((log: any) => log.eventType === "TRANSACTION_SUCCESS")
                  .map((log: any) => {
                    const tx = log.metadata;
                    return (
                      <tr key={log._id} className="hover:bg-gray-950/20">
                        <td className="py-3 px-4 font-mono text-gray-500">{tx.txId?.slice(0, 8)}...</td>
                        <td className="py-3 px-4 font-mono text-gray-300">{tx.senderAccount}</td>
                        <td className="py-3 px-4 font-mono text-gray-300">{tx.receiverAccount}</td>
                        <td className="py-3 px-4 font-mono text-white font-bold">${tx.amount?.toFixed(2)}</td>
                        <td className="py-3 px-4 text-neonRed font-semibold">Flagged</td>
                        <td className="py-3 px-4">
                          <span className="text-[10px] px-2 py-0.5 rounded font-black uppercase bg-neonGreen/10 text-neonGreen">
                            COMPLETED
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleReverseTx(tx.txId)}
                            className="bg-neonRed/10 border border-neonRed/30 hover:bg-neonRed text-neonRed hover:text-white font-bold py-1 px-3 rounded text-[10px] uppercase transition-all"
                          >
                            Reverse
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>

      </main>
    </div>
  );
}
