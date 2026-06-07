"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowLeft, Loader2, CheckCircle } from "lucide-react";
import Link from "next/link";

export default function OtpPage() {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [fingerprint, setFingerprint] = useState("");

  const router = useRouter();

  useEffect(() => {
    const token = sessionStorage.getItem("tempSessionToken");
    const fp = sessionStorage.getItem("deviceFingerprint");
    if (!token) {
      router.push("/login");
    } else {
      setTempToken(token);
      setFingerprint(fp || "");
    }
  }, [router]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6 || isNaN(Number(otp))) {
      setError("Please enter a valid 6-digit code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-fingerprint": fingerprint,
          "x-ip-address": "192.168.1.100" // Demo IP
        },
        body: JSON.stringify({ otp, tempSessionToken: tempToken }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "OTP verification failed.");
        setLoading(false);
        return;
      }

      // Successful! Set user session details in localStorage
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);
      localStorage.setItem("user", JSON.stringify(data.user));

      setSuccess(true);
      setTimeout(() => {
        router.push("/dashboard");
      }, 1500);
    } catch (err) {
      setError("Communication failure. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative px-4">
      {/* Decorative Blur */}
      <div className="absolute top-[30%] left-[30%] w-[300px] h-[300px] rounded-full bg-neonPurple opacity-[0.05] blur-[80px]" />

      <div className="glass-panel w-full max-w-md p-8 rounded-2xl relative">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neonPurple to-neonCyan" />

        <Link href="/login" className="inline-flex items-center gap-1 text-gray-500 hover:text-white text-xs font-semibold uppercase tracking-wider mb-6 transition-all">
          <ArrowLeft className="w-4 h-4" /> Back to Credentials
        </Link>

        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-neonPurple/15 rounded-full mb-3">
            <ShieldAlert className="w-8 h-8 text-neonPurple" />
          </div>
          <h2 className="text-2xl font-bold text-white tracking-wide">MFA Challenge</h2>
          <p className="text-gray-400 text-sm text-center mt-2 leading-relaxed">
            We sent a verification passcode to your registered device. Enter the code below to complete session binding.
          </p>
        </div>

        {error && (
          <div className="bg-neonRed/10 border border-neonRed/30 text-neonRed text-sm p-3 rounded-lg mb-6 flex items-start gap-2">
            <span>🚨</span>
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="bg-neonGreen/10 border border-neonGreen/30 text-neonGreen text-sm p-4 rounded-lg flex flex-col items-center gap-3">
            <CheckCircle className="w-8 h-8 text-neonGreen animate-bounce" />
            <span className="font-semibold">OTP Verification Approved!</span>
            <span className="text-xs text-gray-400">Loading secure digital ledger workspace...</span>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-6">
            <div>
              <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-3 text-center">
                MFA Passcode (6 digits)
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="000 000"
                className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-4 text-center text-white text-2xl font-mono tracking-widest placeholder-gray-800 focus:outline-none focus:border-neonPurple transition-all"
                disabled={loading}
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-neonPurple to-neonCyan text-white font-bold py-3.5 px-4 rounded-lg flex justify-center items-center gap-2 hover:shadow-lg hover:shadow-purple-500/15 transition-all"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Binding Session...
                </>
              ) : (
                "Verify & Open Account"
              )}
            </button>
          </form>
        )}

        <div className="mt-8 text-center text-xs text-gray-600">
          Didn't receive passcode? <span className="text-neonPurple hover:underline cursor-pointer">Resend OTP</span> (cooldown active)
        </div>
      </div>
    </div>
  );
}
