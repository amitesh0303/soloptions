"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { formatUSD } from "@/utils/formatters";
import { calculatePayoff } from "@/utils/blackScholes";

interface PayoffChartProps {
  strike: number;
  premium: number;
  type: "CALL" | "PUT";
  spotPrice: number;
  size?: number;
}

interface TooltipPayload {
  value: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const pnl = payload[0].value;
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm shadow-xl">
      <p className="text-gray-400 mb-1">Spot: {formatUSD(Number(label), 0)}</p>
      <p className={pnl >= 0 ? "text-green-400 font-semibold" : "text-red-400 font-semibold"}>
        P&L: {pnl >= 0 ? "+" : ""}{formatUSD(pnl)}
      </p>
    </div>
  );
}

export function PayoffChart({
  strike,
  premium,
  type,
  spotPrice,
  size = 1,
}: PayoffChartProps) {
  const range = spotPrice * 0.4;
  const min = spotPrice - range;
  const max = spotPrice + range;
  const steps = 80;
  const step = (max - min) / steps;

  const data = Array.from({ length: steps + 1 }, (_, i) => {
    const price = min + i * step;
    const pnl = calculatePayoff(price, strike, type, premium, size);
    return { price: Math.round(price), pnl: parseFloat(pnl.toFixed(2)) };
  });

  const breakeven =
    type === "CALL" ? strike + premium : strike - premium;
  const maxLoss = -premium * size;
  const isCall = type === "CALL";

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-300">
          Payoff at Expiry
        </h3>
        <div className="flex gap-4 text-xs text-gray-500">
          <span>
            Max Loss:{" "}
            <span className="text-red-400 font-medium">
              {formatUSD(maxLoss)}
            </span>
          </span>
          <span>
            Breakeven:{" "}
            <span className="text-yellow-400 font-medium">
              {formatUSD(breakeven, 0)}
            </span>
          </span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
          <XAxis
            dataKey="price"
          tickFormatter={(v) => {
              if (v >= 10000) return `$${(v / 1000).toFixed(0)}k`;
              if (v >= 1000) return `$${(v / 1000).toFixed(1)}k`;
              return `$${v}`;
            }}
            tick={{ fill: "#6b7280", fontSize: 11 }}
            axisLine={{ stroke: "#374151" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatUSD(v, 0)}
            tick={{ fill: "#6b7280", fontSize: 11 }}
            axisLine={{ stroke: "#374151" }}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0} stroke="#4b5563" strokeWidth={1} />
          <ReferenceLine
            x={spotPrice}
            stroke="#3b82f6"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={{
              value: "Spot",
              position: "top",
              fill: "#3b82f6",
              fontSize: 11,
            }}
          />
          <ReferenceLine
            x={breakeven}
            stroke="#eab308"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={{
              value: "B/E",
              position: "top",
              fill: "#eab308",
              fontSize: 11,
            }}
          />
          <Line
            type="monotone"
            dataKey="pnl"
            stroke={isCall ? "#22c55e" : "#ef4444"}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
