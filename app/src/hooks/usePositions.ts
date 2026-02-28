import { Position } from "@/types";
import { addDays, subDays } from "date-fns";

const MOCK_POSITIONS: Position[] = [
  {
    id: "pos-1",
    asset: "SOL",
    type: "CALL",
    strike: 180,
    expiry: addDays(new Date(), 14),
    size: 5,
    premiumPaid: 8.5,
    currentValue: 12.3,
    pnl: 19.0,
    pnlPercent: 44.7,
    status: "ACTIVE",
  },
  {
    id: "pos-2",
    asset: "SOL",
    type: "PUT",
    strike: 160,
    expiry: addDays(new Date(), 7),
    size: 3,
    premiumPaid: 4.2,
    currentValue: 2.1,
    pnl: -6.3,
    pnlPercent: -50.0,
    status: "ACTIVE",
  },
  {
    id: "pos-3",
    asset: "BTC",
    type: "CALL",
    strike: 70000,
    expiry: addDays(new Date(), 30),
    size: 0.1,
    premiumPaid: 2400,
    currentValue: 3100,
    pnl: 70.0,
    pnlPercent: 29.2,
    status: "ACTIVE",
  },
  {
    id: "pos-4",
    asset: "ETH",
    type: "CALL",
    strike: 3500,
    expiry: subDays(new Date(), 3),
    size: 2,
    premiumPaid: 150,
    currentValue: 0,
    pnl: -300,
    pnlPercent: -100.0,
    status: "EXPIRED",
  },
  {
    id: "pos-5",
    asset: "SOL",
    type: "CALL",
    strike: 170,
    expiry: subDays(new Date(), 10),
    size: 10,
    premiumPaid: 6.0,
    currentValue: 0,
    pnl: 140.0,
    pnlPercent: 233.3,
    status: "EXERCISED",
  },
];

export function getMockPositions(): Position[] {
  return MOCK_POSITIONS;
}
