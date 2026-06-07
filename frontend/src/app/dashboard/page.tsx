"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  Shield, Wallet, CreditCard, ArrowRightLeft, History, LogOut, 
  User, Bell, ShieldCheck, ShieldAlert, KeyRound, Loader2, Sparkles
} from "lucide-react";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  const router = useRouter();

  useEffect(() => {
    const fetchDashboardData = async () => {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const res = await fetch("/api/banking/dashboard-data", {
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            localStorage.clear();
            router.push("/login");
            return;
          }
          throw new Error("Failed to load dashboard metrics");
        }

        const payload = await res.json();
        setData(payload);
      } catch (err: any) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [router]);

  const handleLogout = async () => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });
      } catch {}
    }
    localStorage.clear();
    router.push("/login");
  };

  const toggleCardLock = async (cardId: string, currentStatus: string) => {
    const token = localStorage.getItem("accessToken");
    const nextStatus = currentStatus === "ACTIVE" ? "FROZEN" : "ACTIVE";
    try {
      const res = await fetch("/api/banking/card/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ cardId, status: nextStatus })
      });
      if (res.ok) {
        // Refresh local cards state
        setData((prev: any) => ({
          ...prev,
          cards: prev.cards.map((c: any) => c.id === cardId ? { ...c, status: nextStatus } : c)
        }));
      }
    } catch {}
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 text-neonCyan animate-spin" />
        <span className="text-sm text-gray-400 font-semibold uppercase tracking-wider">Decrypting Ledger Workspace...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="glass-panel max-w-md w-full p-8 rounded-2xl text-center border-neonRed/30">
          <ShieldAlert className="w-12 h-12 text-neonRed mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Ledger Authentication Error</h3>
          <p className="text-gray-400 text-sm mb-6">{error}</p>
          <button onClick={() => router.push("/login")} className="bg-neonRed text-white py-2 px-6 rounded-lg font-bold">
            Re-Authenticate
          </button>
        </div>
      </div>
    );
  }

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  return (
    <div className="min-h-screen flex flex-col bg-darkBg text-gray-200">
      {/* Top Navbar */}
      <header className="glass-panel sticky top-0 z-40 py-4 px-6 md:px-12 flex justify-between items-center border-b border-borderGray">
        <div className="flex items-center gap-2">
          <Shield className="w-7 h-7 text-neonCyan" />
          <span className="font-extrabold text-lg tracking-wider bg-gradient-to-r from-neonCyan to-neonPurple bg-clip-text text-transparent">
            AEGIS DIGITAL
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-gray-950/80 border border-borderGray px-3 py-1.5 rounded-lg text-xs font-semibold">
            <div className="w-2.5 h-2.5 rounded-full bg-neonGreen animate-ping" />
            <span>Secure Node Connected</span>
          </div>

          <button onClick={handleLogout} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-neonRed transition-all">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Grid Workspace */}
      <main className="flex-grow p-6 md:p-12 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left / Center - Accounts & Cards */}
        <div className="lg:col-span-2 space-y-8">
          {/* Welcome Card */}
          <div className="glass-panel p-8 rounded-2xl relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold text-white flex items-center gap-2">
                Hello, {user.username || "Initiator"} <Sparkles className="w-6 h-6 text-neonCyan" />
              </h2>
              <p className="text-gray-400 text-sm">
                Account Number: <span className="font-mono text-white">{data.account.accountNumber}</span> | IFSC: <span className="font-mono text-white">{data.account.ifscCode}</span>
              </p>
            </div>
            <Link href="/transfer" className="glow-effect flex items-center gap-2 bg-gradient-to-r from-neonCyan to-neonPurple text-white font-bold py-3 px-6 rounded-lg text-sm shadow-md transition-all">
              <ArrowRightLeft className="w-4 h-4" /> Move Capital
            </Link>
          </div>

          {/* Balance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bank Checking Account */}
            <div className="glass-panel p-6 rounded-xl relative overflow-hidden">
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Aegis Core Savings</span>
                <ShieldCheck className="w-5 h-5 text-neonGreen" />
              </div>
              <h3 className="text-3xl font-black text-white font-mono">${data.account.balance.toFixed(2)}</h3>
              <div className="mt-4 flex items-center gap-1.5 text-xs text-neonGreen font-semibold">
                <span>Account Status: {data.account.status}</span>
              </div>
            </div>

            {/* Wallet Balance */}
            <div className="glass-panel p-6 rounded-xl relative overflow-hidden">
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Virtual Cyber Wallet</span>
                <Wallet className="w-5 h-5 text-neonCyan" />
              </div>
              <h3 className="text-3xl font-black text-white font-mono">${data.wallet.balance.toFixed(2)}</h3>
              <div className="mt-4 flex items-center gap-1.5 text-xs text-neonCyan font-semibold">
                <span>Wallet Status: {data.wallet.status}</span>
              </div>
            </div>
          </div>

          {/* Cards Manager */}
          <div className="glass-panel p-6 rounded-xl">
            <h3 className="font-bold text-lg text-white mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-neonCyan" /> Locked Hardware Cards
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.cards.map((card: any) => (
                <div key={card.id} className="relative bg-gradient-to-br from-gray-900 to-gray-950 p-6 rounded-xl border border-borderGray overflow-hidden flex flex-col justify-between h-40">
                  {/* Neon Status bar */}
                  <div className={`absolute top-0 right-0 left-0 h-1 ${card.status === "ACTIVE" ? "bg-neonGreen" : "bg-neonRed"}`} />
                  
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">VISA SECURE</div>
                      <div className="text-sm font-semibold text-gray-400 mt-1">{card.cardNumber}</div>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${card.status === "ACTIVE" ? "bg-neonGreen/10 text-neonGreen border border-neonGreen/20" : "bg-neonRed/10 text-neonRed border border-neonRed/20"}`}>
                      {card.status}
                    </span>
                  </div>

                  <div className="flex justify-between items-end">
                    <div>
                      <div className="text-[9px] text-gray-600 font-bold uppercase">EXPIRY</div>
                      <div className="text-xs text-white font-mono">{card.expiryDate}</div>
                    </div>
                    <button 
                      onClick={() => toggleCardLock(card.id, card.status)}
                      className={`text-xs font-bold py-1.5 px-3 rounded-lg border transition-all ${
                        card.status === "ACTIVE" 
                          ? "border-neonRed/30 hover:bg-neonRed/10 text-neonRed" 
                          : "border-neonGreen/30 hover:bg-neonGreen/10 text-neonGreen"
                      }`}
                    >
                      {card.status === "ACTIVE" ? "Lock Card" : "Unlock Card"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Transaction History Ledger */}
          <div className="glass-panel p-6 rounded-xl">
            <h3 className="font-bold text-lg text-white mb-6 flex items-center gap-2">
              <History className="w-5 h-5 text-neonPurple" /> Transaction Ledger
            </h3>
            <div className="space-y-4">
              {data.transactions.length === 0 ? (
                <div className="text-center py-8 text-gray-600 text-sm">No transaction audit logs found.</div>
              ) : (
                data.transactions.map((tx: any) => {
                  const isSender = tx.sender_account === data.account.accountNumber;
                  return (
                    <div key={tx.id} className="flex justify-between items-center p-4 rounded-lg bg-gray-950/40 border border-borderGray/50">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-white">
                          {isSender ? `To: ${tx.receiver_account}` : `From: ${tx.sender_account}`}
                        </div>
                        <div className="text-xs text-gray-500">
                          {tx.description || "Digital Transfer"} | {new Date(tx.created_at).toLocaleString()}
                        </div>
                      </div>
                      
                      <div className="text-right space-y-1.5">
                        <div className={`text-sm font-extrabold font-mono ${isSender ? "text-neonRed" : "text-neonGreen"}`}>
                          {isSender ? "-" : "+"}${Number(tx.amount).toFixed(2)}
                        </div>
                        <div className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                          tx.threat_level === "LOW" ? "bg-neonGreen/10 text-neonGreen" : "bg-neonRed/10 text-neonRed"
                        }`}>
                          Risk Score: {tx.risk_score}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

        {/* Right Side - Security Profile Panel */}
        <div className="space-y-8">
          
          {/* Aegis AI Risk Center */}
          <div className="glass-panel p-6 rounded-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neonCyan to-neonPurple" />
            
            <h3 className="font-bold text-lg text-white mb-6 flex items-center gap-2">
              <Shield className="w-5 h-5 text-neonCyan" /> Aegis AI Threat Profile
            </h3>

            <div className="flex flex-col items-center justify-center py-6 border-b border-borderGray">
              {/* Radial Score Wheel */}
              <div className="relative w-32 h-32 flex items-center justify-center rounded-full border-4 border-gray-800">
                {/* Simulated color bar */}
                <div className={`absolute inset-0 rounded-full border-4 ${
                  data.securityProfile.currentRiskScore > 50 ? "border-neonRed" : "border-neonCyan"
                } animate-pulse`} style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)", opacity: 0.15 }} />
                <div className="text-center">
                  <div className="text-3xl font-black text-white font-mono">{data.securityProfile.currentRiskScore}</div>
                  <div className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">Risk Index</div>
                </div>
              </div>
              
              <div className="text-center mt-4">
                <div className="text-sm font-bold text-white">
                  Security Status: {data.securityProfile.accountStatus === "ACTIVE" ? "SECURED" : "FLAGGED"}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Engine scanning actively from node {data.securityProfile.deviceFingerprint?.slice(-8)}
                </p>
              </div>
            </div>

            {/* Diagnostics Stats */}
            <div className="py-4 space-y-4 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Device Signature</span>
                <span className="font-mono text-gray-300">{data.securityProfile.deviceFingerprint?.slice(0, 16)}...</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Cyber Shield Status</span>
                <span className="text-neonGreen font-semibold">ACTIVATED</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">MFA Level</span>
                <span className="text-neonPurple font-semibold">2FA SMS Enabled</span>
              </div>
            </div>
          </div>

          {/* Quick Security Tips */}
          <div className="glass-panel p-6 rounded-xl border-dashed border-borderGray">
            <h4 className="font-bold text-xs uppercase tracking-wider text-white mb-2 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-neonPurple" /> Securing Your Accounts
            </h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              Our AI engine tracks abnormal velocity and geographical changes. Logging in from a VPN or requesting multiple transfers in under 60 seconds triggers secondary verification requirements automatically.
            </p>
          </div>

        </div>

      </main>
    </div>
  );
}
