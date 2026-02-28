"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { formatAddress } from "@/utils/formatters";

export function WalletButton() {
  const [connected, setConnected] = useState(false);
  const [address] = useState("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU");

  const handleClick = () => {
    setConnected((prev) => !prev);
  };

  return (
    <button
      onClick={handleClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
        connected
          ? "bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700"
          : "bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20"
      }`}
    >
      <Wallet className="w-4 h-4" />
      <span>{connected ? formatAddress(address) : "Connect Wallet"}</span>
    </button>
  );
}
