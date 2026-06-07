"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, ShieldCheck, ArrowRightLeft, ShieldAlert, 
  HelpCircle, UserCheck, Plus, Sparkles, Loader2, KeySquare
} from "lucide-react";

export default function TransferPage() {
  const [receiverAccount, setReceiverAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  const [newBenName, setNewBenName] = useState("");
  const [newBenAccount, setNewBenAccount] = useState("");
  
  // States for processing
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  
  // OTP Verification overlay
  const [otpRequired, setOtpRequired] = useState(false);
  const [pendingTxId, setPendingTxId] = useState("");
  const [txOtp, setTxOtp] = useState("");

  const router = useRouter();

  useEffect(() => {
    const fetchBeneficiaries = async () => {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        router.push("/login");
        return;
      }
      try {
        const res = await fetch("/api/banking/beneficiaries", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
          const list = await res.json();
          setBeneficiaries(list);
        }
      } catch {}
    };
    fetchBeneficiaries();
  }, [router]);

  const handleLinkBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBenName || !newBenAccount) return;
    setError("");

    const token = localStorage.getItem("accessToken");
    try {
      const res = await fetch("/api/banking/add-beneficiary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ name: newBenName, accountNumber: newBenAccount })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to link beneficiary.");
        return;
      }
      setBeneficiaries(prev => [...prev, data]);
      setNewBenName("");
      setNewBenAccount("");
    } catch {
      setError("Failed to link beneficiary.");
    }
  };

  const handleInitiateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiverAccount || !amount || Number(amount) <= 0) {
      setError("Please fill out receiver details and specify transfer value.");
      return;
    }

    setLoading(true);
    setError("");

    const token = localStorage.getItem("accessToken");
    try {
      const res = await fetch("/api/transactions/transfer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "x-ip-address": "192.168.1.100" // Simulated client context
        },
        body: JSON.stringify({ receiverAccount, amount: Number(amount), description })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Transaction declined.");
        setLoading(false);
        return;
      }

      if (data.otpRequired) {
        setOtpRequired(true);
        setPendingTxId(data.transactionId);
      } else {
        setSuccess(true);
        setTimeout(() => {
          router.push("/dashboard");
        }, 1500);
      }
    } catch {
      setError("Connection failure downstream. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (txOtp.length !== 6) {
      setError("Please enter a valid 6-digit verification code.");
      return;
    }

    setLoading(true);
    setError("");

    const token = localStorage.getItem("accessToken");
    try {
      const res = await fetch("/api/transactions/verify-transfer-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ transactionId: pendingTxId, otp: txOtp })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "OTP verification failed.");
        setLoading(false);
        return;
      }

      setSuccess(true);
      setOtpRequired(false);
      setTimeout(() => {
        router.push("/dashboard");
      }, 1500);
    } catch {
      setError("Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-darkBg text-gray-200 p-6 md:p-12 relative">
      <div className="absolute top-[10%] left-[20%] w-[350px] h-[350px] rounded-full bg-neonCyan/5 blur-[90px] pointer-events-none" />

      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Navigation Head */}
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-gray-500 hover:text-white text-xs font-bold uppercase tracking-wider transition-all mb-4">
          <ArrowLeft className="w-4 h-4" /> Return to Dashboard
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Panel: Transaction Forms */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Primary Form Card */}
            <div className="glass-panel p-8 rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neonCyan to-neonPurple" />

              <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-neonCyan" /> Capital Wire Ledger
              </h2>

              {error && (
                <div className="bg-neonRed/10 border border-neonRed/30 text-neonRed text-sm p-3 rounded-lg mb-6 flex items-start gap-2">
                  <span>🚨</span>
                  <span>{error}</span>
                </div>
              )}

              {success ? (
                <div className="bg-neonGreen/10 border border-neonGreen/30 text-neonGreen text-sm p-6 rounded-lg text-center flex flex-col items-center gap-3">
                  <ShieldCheck className="w-12 h-12 text-neonGreen animate-bounce" />
                  <span className="font-extrabold text-lg text-white">Transfer Cleared!</span>
                  <span className="text-gray-400">Capital successfully debited and moved downstream.</span>
                </div>
              ) : otpRequired ? (
                /* OTP challenge input form */
                <form onSubmit={handleVerifyOtp} className="space-y-6">
                  <div className="bg-neonPurple/10 border border-neonPurple/30 text-neonPurple text-xs p-3.5 rounded-lg leading-relaxed flex items-start gap-2">
                    <KeySquare className="w-5 h-5 flex-shrink-0" />
                    <span>
                      <strong>Anomaly Alert:</strong> Aegis AI requires secondary verification code to execute this high-value transaction. Enter OTP.
                    </span>
                  </div>

                  <div>
                    <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2 text-center">
                      Security Transfer OTP (6 digits)
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={txOtp}
                      onChange={(e) => setTxOtp(e.target.value)}
                      placeholder="000000"
                      className="w-full bg-gray-950 border border-borderGray rounded-lg py-3.5 text-center text-xl font-mono tracking-widest focus:outline-none focus:border-neonPurple text-white"
                      disabled={loading}
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-neonPurple hover:bg-purple-600 text-white font-bold py-3 rounded-lg flex justify-center items-center gap-2 transition-all"
                    disabled={loading}
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verify & Clear Funds"}
                  </button>
                </form>
              ) : (
                /* Standard transfer inputs */
                <form onSubmit={handleInitiateTransfer} className="space-y-5">
                  
                  <div>
                    <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                      Destination Account Number
                    </label>
                    <input
                      type="text"
                      value={receiverAccount}
                      onChange={(e) => setReceiverAccount(e.target.value)}
                      placeholder="AC1234567890"
                      className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-3 px-4 text-white text-sm placeholder-gray-700 focus:outline-none focus:border-neonCyan transition-all font-mono"
                      disabled={loading}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                        Transfer Amount ($)
                      </label>
                      <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-3 px-4 text-white text-sm placeholder-gray-700 focus:outline-none focus:border-neonCyan transition-all font-mono"
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                        Ledger Currency
                      </label>
                      <select className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-3 px-4 text-white text-sm focus:outline-none focus:border-neonCyan transition-all" disabled>
                        <option>USD ($)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                      Transaction Description / Memo
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Invoice, payment, rent..."
                      className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-3 px-4 text-white text-sm placeholder-gray-700 focus:outline-none focus:border-neonCyan transition-all"
                      disabled={loading}
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-gradient-to-r from-neonCyan to-neonPurple text-white font-bold py-3.5 px-4 rounded-lg flex justify-center items-center gap-2 hover:shadow-lg hover:shadow-cyan-500/15 transition-all mt-6"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" /> Verifying with AI Engine...
                      </>
                    ) : (
                      <>
                        Initiate AI-Protected Transfer <Sparkles className="w-4 h-4 text-white" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Link new Beneficiary Form */}
            <div className="glass-panel p-6 rounded-xl">
              <h3 className="font-bold text-sm text-white mb-4 flex items-center gap-1.5 uppercase tracking-wide">
                <Plus className="w-4 h-4 text-neonCyan" /> Link Trusted Beneficiary
              </h3>
              <form onSubmit={handleLinkBeneficiary} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-gray-500 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    Beneficiary Name
                  </label>
                  <input
                    type="text"
                    value={newBenName}
                    onChange={(e) => setNewBenName(e.target.value)}
                    placeholder="Alice Cooper"
                    className="w-full bg-gray-950/60 border border-borderGray rounded-lg py-2 px-3 text-white text-xs focus:outline-none focus:border-neonCyan"
                  />
                </div>

                <div>
                  <label className="block text-gray-500 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={newBenAccount}
                    onChange={(e) => setNewBenAccount(e.target.value)}
                    placeholder="AC9876543210"
                    className="w-full bg-gray-950/60 border border-borderGray rounded-lg py-2 px-3 text-white text-xs focus:outline-none focus:border-neonCyan font-mono"
                  />
                </div>

                <button type="submit" className="bg-gray-900 border border-borderGray hover:bg-gray-800 text-white font-semibold py-2 px-4 rounded-lg text-xs transition-all h-[38px] flex items-center justify-center gap-1">
                  Link Account
                </button>
              </form>
            </div>

          </div>

          {/* Right Panel: Beneficiary Quick List */}
          <div className="space-y-6">
            
            <div className="glass-panel p-6 rounded-xl">
              <h3 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-neonCyan" /> Saved Beneficiaries
              </h3>

              <div className="space-y-3">
                {beneficiaries.length === 0 ? (
                  <div className="text-center py-6 text-xs text-gray-600">No linked accounts found.</div>
                ) : (
                  beneficiaries.map((ben) => (
                    <button
                      key={ben.id}
                      onClick={() => setReceiverAccount(ben.beneficiary_account_number)}
                      className="w-full text-left p-3 rounded-lg bg-gray-950/40 border border-borderGray/50 hover:border-neonCyan/40 flex justify-between items-center transition-all group"
                    >
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-neonCyan transition-colors">{ben.name}</div>
                        <div className="text-[10px] text-gray-500 font-mono mt-0.5">{ben.beneficiary_account_number}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] text-gray-500 font-bold uppercase">TRUST SCORE</div>
                        <div className="text-xs font-bold text-neonGreen">{ben.trust_score}%</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Quick Warning limits note */}
            <div className="glass-panel p-5 rounded-xl border-dashed border-borderGray text-xs space-y-2">
              <h4 className="font-bold text-white uppercase tracking-wider flex items-center gap-1 text-[10px]">
                <ShieldAlert className="w-4 h-4 text-neonOrange" /> Transfer Threshold limits
              </h4>
              <p className="text-gray-500 leading-relaxed">
                Daily cumulative transfer capacity is limited to <strong>$5,000.00</strong>. Transactions exceeding $1,000.00 or targeting unverified beneficiaries are automatically challenged by Aegis MFA policies.
              </p>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
