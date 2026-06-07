"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, Lock, User, Key, Eye, EyeOff, Loader2 } from "lucide-react";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deviceFingerprint, setDeviceFingerprint] = useState("");

  const router = useRouter();

  // Generate browser fingerprint upon mounting
  useEffect(() => {
    const gatherFingerprint = () => {
      const parts = [
        navigator.userAgent,
        navigator.language,
        window.screen.colorDepth,
        window.screen.width + "x" + window.screen.height,
        new Date().getTimezoneOffset(),
        navigator.hardwareConcurrency || "unknown",
        // Extract canvas rendering finger
        (() => {
          try {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            if (!ctx) return "no-canvas";
            ctx.textBaseline = "top";
            ctx.font = "14px 'Arial'";
            ctx.textBaseline = "alphabetic";
            ctx.fillStyle = "#f60";
            ctx.fillRect(125, 1, 62, 20);
            ctx.fillStyle = "#069";
            ctx.fillText("AegisFingerprint1042", 2, 15);
            return canvas.toDataURL().slice(-40);
          } catch {
            return "canvas-error";
          }
        })()
      ];
      // Generate simple hash from string array
      const rawString = parts.join("||");
      let hash = 0;
      for (let i = 0; i < rawString.length; i++) {
        const char = rawString.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash; // Convert to 32bit integer
      }
      return "DEV-FP-" + Math.abs(hash).toString(16).toUpperCase();
    };

    setDeviceFingerprint(gatherFingerprint());
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier || !password) {
      setError("Please fill out all credentials.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-fingerprint": deviceFingerprint,
          "x-ip-address": "192.168.1.100", // Demo IP
          "x-country": "US",
          "x-city": "San Francisco"
        },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login validation failed.");
        setLoading(false);
        return;
      }

      if (data.otpRequired) {
        // Cache token and device fingerprint temporarily for OTP verify stage
        sessionStorage.setItem("tempSessionToken", data.tempSessionToken);
        sessionStorage.setItem("deviceFingerprint", deviceFingerprint);
        router.push("/otp");
      } else {
        setError("Invalid server login mapping.");
      }
    } catch (err) {
      setError("Unable to contact gateway. Check server logs.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative px-4">
      {/* Decorative Spheres */}
      <div className="absolute top-[20%] left-[25%] w-[350px] h-[350px] rounded-full bg-neonCyan opacity-[0.05] blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[25%] w-[350px] h-[350px] rounded-full bg-neonPurple opacity-[0.05] blur-[100px] pointer-events-none" />

      <div className="glass-panel w-full max-w-md p-8 rounded-2xl relative overflow-hidden">
        {/* Security bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neonCyan to-neonPurple" />

        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-neonCyan/15 rounded-full mb-3">
            <Shield className="w-8 h-8 text-neonCyan" />
          </div>
          <h2 className="text-2xl font-bold text-white tracking-wide">Aegis Security Gate</h2>
          <p className="text-gray-400 text-sm mt-1">Provide credential credentials for verification</p>
        </div>

        {error && (
          <div className="bg-neonRed/10 border border-neonRed/30 text-neonRed text-sm p-3 rounded-lg mb-6 flex items-start gap-2">
            <span className="font-bold">🚨</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
              Username, Email, or Phone
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@securebank.com"
                className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-3 pl-11 pr-4 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-neonCyan transition-all"
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <label className="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
              Security Keyphrase (Password)
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-gray-950/70 border border-borderGray rounded-lg py-3 pl-11 pr-11 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-neonCyan transition-all"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-neonCyan hover:underline cursor-pointer">Forgot passcode?</span>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-neonCyan to-neonPurple text-white font-bold py-3 px-4 rounded-lg flex justify-center items-center gap-2 hover:shadow-lg hover:shadow-cyan-500/15 transition-all mt-4"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Verifying Signatures...
              </>
            ) : (
              <>
                <Key className="w-5 h-5" /> Authenticate
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-borderGray text-center text-sm text-gray-500">
          First time access?{" "}
          <Link href="/register" className="text-neonCyan hover:underline font-semibold">
            Onboard new account
          </Link>
        </div>

        {deviceFingerprint && (
          <div className="mt-4 text-[10px] text-gray-700 text-center font-mono">
            Biometric Fingerprint Binding: {deviceFingerprint}
          </div>
        )}
      </div>
    </div>
  );
}
