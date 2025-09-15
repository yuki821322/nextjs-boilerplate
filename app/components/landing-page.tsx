'use client'

import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 flex items-center justify-center">
      <div className="bg-white/70 backdrop-blur-sm p-8 rounded-2xl shadow-xl border border-white/30 max-w-md w-full mx-4">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-purple-800 mb-4">✨ Todo App</h1>
          <p className="text-purple-600 mb-8">
            📝 Organize your tasks and boost your productivity with our simple and elegant todo application.
          </p>
          
          <div className="space-y-4">
            <Link
              href="/api/auth/login"
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-3 px-4 rounded-xl transition duration-300 block text-center shadow-lg transform hover:scale-105"
            >
              🔐 Sign In
            </Link>
            
            <Link
              href="/api/auth/login?screen_hint=signup"
              className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-white font-bold py-3 px-4 rounded-xl transition duration-300 block text-center shadow-lg transform hover:scale-105"
            >
              🚀 Sign Up
            </Link>
          </div>
          
          <div className="mt-8 text-sm text-purple-500">
            <p>🔒 Secure authentication with Auth0</p>
            <p>📋 Personal todo lists</p>
            <p>⚡ Real-time updates</p>
          </div>
        </div>
      </div>
    </div>
  );
}
