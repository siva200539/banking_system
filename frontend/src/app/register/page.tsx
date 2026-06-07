"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert, UserPlus, FileText, Lock, User, Mail, Phone, Loader2, Check } from "lucide-react";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const router = useRouter();

  // Password rules validation
  const rules = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password)
  };

  const isFormValid = fullName && email && username && phone && Object.values(rules).every(Boolean);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) {
      setError("Please complete all fields and meet password requirements.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, username, phone, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Onboarding failed.");
        setLoading(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err) {
      setError("Gateway communication error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative py-12 px-4">
      {/* Background decorations */}
      <div className="absolute top-[10%] left-[15%] w-[400px] h-[400px] bg-neonCyan/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[15%] w-[400px] h-[400px] bg-neonPurple/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="glass-panel w-full max-w-lg p-8 rounded-2xl relative">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neonCyan via-neonPurple to-neonGreen" />

        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-neonCyan/15 rounded-full mb-3">
            <UserPlus className="w-8 h-8 text-neonCyan" />
          </div>
          <h2 className="text-2xl font-bold text-white tracking-wide">Aegis Onboarding</h2>
          <p className="text-gray-400 text-sm mt-1">Initialize dummy KYC record & account ledger</p>
        </div>

        {error && (
          <div className="bg-neonRed/10 border border-neonRed/30 text-neonRed text-sm p-3 rounded-lg mb-6 flex items-start gap-2">
            <span>🚨</span>
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="bg-neonGreen/10 border border-neonGreen/30 text-neonGreen text-sm p-6 rounded-lg text-center flex flex-col items-center gap-3">
            <Check className="w-10 h-10 p-2 bg-neonGreen/20 rounded-full animate-bounce" />
            <span className="font-semibold text-lg text-white">KYC Ledger Created!</span>
            <span className="text-sm text-gray-300">
              Account created successfully with a seed balance of $1,000.00 and wallet of $500.00.
            </span>
            <span className="text-xs text-gray-500">Redirecting to credentials validation gate...</span>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Full Legal Name
                </label>
                <div className="relative">
                  <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-neonCyan transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Username
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="johndoe"
                    className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-neonCyan transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="doe@securebank.com"
                    className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-neonCyan transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 0199"
                    className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-neonCyan transition-all"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                Security Keyphrase (Password)
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-neonCyan transition-all"
                />
              </div>

              {/* Password strength checklist */}
              <div className="mt-3 grid grid-cols-2 gap-2 p-3 bg-gray-950/40 rounded-lg border border-borderGray">
                <div className="flex items-center gap-1.5 text-xs">
                  <div className={`w-2.5 h-2.5 rounded-full ${rules.length ? "bg-neonGreen" : "bg-gray-800"}`} />
                  <span className={rules.length ? "text-gray-300" : "text-gray-600"}>8+ Characters</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <div className={`w-2.5 h-2.5 rounded-full ${rules.upper ? "bg-neonGreen" : "bg-gray-800"}`} />
                  <span className={rules.upper ? "text-gray-300" : "text-gray-600"}>Uppercase Letter</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <div className={`w-2.5 h-2.5 rounded-full ${rules.number ? "bg-neonGreen" : "bg-gray-800"}`} />
                  <span className={rules.number ? "text-gray-300" : "text-gray-600"}>Number Code</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <div className={`w-2.5 h-2.5 rounded-full ${rules.special ? "bg-neonGreen" : "bg-gray-800"}`} />
                  <span className={rules.special ? "text-gray-300" : "text-gray-600"}>Special Character</span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className={`w-full font-bold py-3 px-4 rounded-lg flex justify-center items-center gap-2 transition-all mt-6 ${
                isFormValid
                  ? "bg-gradient-to-r from-neonCyan via-neonPurple to-neonGreen text-white hover:shadow-lg hover:shadow-cyan-500/15 cursor-pointer"
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              }`}
              disabled={loading || !isFormValid}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Registering Ledger...
                </>
              ) : (
                "Initialize Account Ledger"
              )}
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-borderGray text-center text-sm text-gray-500">
          Already onboarded?{" "}
          <Link href="/login" className="text-neonCyan hover:underline font-semibold">
            Return to secure login
          </Link>
        </div>
      </div>
    </div>
  );
}
