"use client";

import Link from "next/link";
import { Shield, Cpu, Activity, Lock, ArrowRight, Server } from "lucide-react";
import { motion } from "framer-motion";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen justify-between relative overflow-hidden">
      {/* Decorative Blur Spheres */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-neonPurple opacity-[0.08] blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-neonCyan opacity-[0.08] blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="glass-panel w-full sticky top-0 z-50 py-4 px-6 md:px-12 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Shield className="w-8 h-8 text-neonCyan" />
          <span className="font-extrabold text-xl tracking-wider bg-gradient-to-r from-neonCyan to-neonPurple bg-clip-text text-transparent">
            AEGIS BANK
          </span>
        </div>
        <nav className="flex items-center gap-6">
          <Link href="/login" className="text-gray-400 hover:text-white transition-colors text-sm font-semibold">
            Sign In
          </Link>
          <Link href="/register" className="glass-panel text-white hover:text-neonCyan border-borderGray px-4 py-2 rounded-lg text-sm font-semibold transition-all">
            Join Platform
          </Link>
        </nav>
      </header>

      {/* Hero Section */}
      <main className="flex-grow flex flex-col items-center justify-center text-center px-4 py-16 md:py-24 z-10 max-w-6xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-neonCyan/30 bg-neonCyan/10 text-neonCyan text-xs font-semibold uppercase tracking-wider mb-4">
            <Cpu className="w-4 h-4 animate-pulse" />
            AI-Engine Activated: V3.5 Real-Time Scanning
          </div>
          
          <h1 className="text-4xl md:text-6xl font-extrabold leading-tight text-white">
            Next-Gen Banking Protected by <br />
            <span className="bg-gradient-to-r from-neonCyan via-neonPurple to-neonGreen bg-clip-text text-transparent">
              Real-Time Security AI
            </span>
          </h1>

          <p className="text-gray-400 text-lg md:text-xl max-w-3xl mx-auto leading-relaxed">
            Experience ultra-secure digital banking. Aegis defends your capital with instant biometric fingerprinting, network validation, and automated machine learning threat detection.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
            <Link 
              href="/login" 
              className="glow-effect flex items-center justify-center gap-2 bg-gradient-to-r from-neonCyan to-neonPurple text-white font-bold py-3 px-8 rounded-lg shadow-lg hover:shadow-cyan-500/20 transition-all"
            >
              Access Secure App <ArrowRight className="w-5 h-5" />
            </Link>
            
            <Link 
              href="/admin" 
              className="flex items-center justify-center gap-2 bg-gray-900 border border-borderGray hover:bg-gray-800 text-gray-300 font-semibold py-3 px-8 rounded-lg transition-all"
            >
              <Server className="w-5 h-5 text-neonPurple" /> Launch SOC Dashboard
            </Link>
          </div>
        </motion.div>

        {/* Feature Grid */}
        <section className="grid grid-cols-1 md:grid-cols-4 gap-6 w-full mt-24">
          <div className="glass-panel p-6 rounded-xl text-left transition-all">
            <div className="p-3 bg-neonCyan/10 w-fit rounded-lg mb-4">
              <Cpu className="w-6 h-6 text-neonCyan" />
            </div>
            <h3 className="font-bold text-lg text-white mb-2">Cognitive Anomaly AI</h3>
            <p className="text-gray-400 text-sm">Inline neural evaluation of device metadata, impossible travel, and behavior anomalies.</p>
          </div>

          <div className="glass-panel p-6 rounded-xl text-left transition-all">
            <div className="p-3 bg-neonPurple/10 w-fit rounded-lg mb-4">
              <Activity className="w-6 h-6 text-neonPurple" />
            </div>
            <h3 className="font-bold text-lg text-white mb-2">SOC Threat Stream</h3>
            <p className="text-gray-400 text-sm">Real-time security pipeline broadcasting XSS/SQLi and suspicious velocity events instantly.</p>
          </div>

          <div className="glass-panel p-6 rounded-xl text-left transition-all">
            <div className="p-3 bg-neonGreen/10 w-fit rounded-lg mb-4">
              <Lock className="w-6 h-6 text-neonGreen" />
            </div>
            <h3 className="font-bold text-lg text-white mb-2">Adaptive Verification</h3>
            <p className="text-gray-400 text-sm">Smart challenge systems invoking multi-factor authorization codes on suspicious transactions.</p>
          </div>

          <div className="glass-panel p-6 rounded-xl text-left transition-all">
            <div className="p-3 bg-neonRed/10 w-fit rounded-lg mb-4">
              <Shield className="w-6 h-6 text-neonRed" />
            </div>
            <h3 className="font-bold text-lg text-white mb-2">Admin Lockdowns</h3>
            <p className="text-gray-400 text-sm">Instant SOC actions to freeze compromised wallets, revoke sessions, and reverse transactions.</p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="glass-panel w-full py-6 px-12 flex flex-col md:flex-row justify-between items-center text-gray-500 text-xs border-t border-borderGray mt-12 z-10">
        <div>&copy; 2026 Aegis Global Banking Security Corp. All Rights Reserved.</div>
        <div className="flex gap-6 mt-4 md:mt-0">
          <span className="hover:text-gray-400 cursor-pointer">Security Ledger</span>
          <span className="hover:text-gray-400 cursor-pointer">SOC Audits</span>
          <span className="hover:text-gray-400 cursor-pointer">Developer API</span>
        </div>
      </footer>
    </div>
  );
}
