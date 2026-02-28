"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface ExpiryCountdownProps {
  expiry: Date;
  compact?: boolean;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number;
}

function getTimeLeft(expiry: Date): TimeLeft {
  const total = expiry.getTime() - Date.now();
  if (total <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };

  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  const hours = Math.floor((total % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((total % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((total % (1000 * 60)) / 1000);

  return { days, hours, minutes, seconds, total };
}

export function ExpiryCountdown({ expiry, compact = false }: ExpiryCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(getTimeLeft(expiry));

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(getTimeLeft(expiry));
    }, 1000);
    return () => clearInterval(interval);
  }, [expiry]);

  const isExpired = timeLeft.total <= 0;
  const isUrgent = timeLeft.total > 0 && timeLeft.days === 0 && timeLeft.hours < 24;

  if (isExpired) {
    return (
      <span className="text-gray-500 text-sm font-medium">Expired</span>
    );
  }

  if (compact) {
    return (
      <span
        className={`font-mono text-sm font-medium ${
          isUrgent ? "text-red-400" : "text-gray-300"
        }`}
      >
        {timeLeft.days > 0 ? `${timeLeft.days}d ` : ""}
        {String(timeLeft.hours).padStart(2, "0")}:
        {String(timeLeft.minutes).padStart(2, "0")}:
        {String(timeLeft.seconds).padStart(2, "0")}
      </span>
    );
  }

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      className={`flex items-center gap-2 ${
        isUrgent ? "text-red-400" : "text-gray-300"
      }`}
    >
      <Clock className="w-4 h-4 shrink-0" />
      <div className="flex items-center gap-1 font-mono text-sm font-medium">
        {timeLeft.days > 0 && (
          <>
            <span>{timeLeft.days}</span>
            <span className="text-gray-600 text-xs">d</span>
          </>
        )}
        <span>{pad(timeLeft.hours)}</span>
        <span className="text-gray-600">:</span>
        <span>{pad(timeLeft.minutes)}</span>
        <span className="text-gray-600">:</span>
        <span>{pad(timeLeft.seconds)}</span>
      </div>
    </div>
  );
}
