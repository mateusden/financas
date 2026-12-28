export type Account = { id: string; name: string; initial_balance_cents: number };
export type Category = { id: string; name: string; kind: "income" | "expense" };
export type TxKind = "income" | "expense" | "transfer";
export type Transaction = {
  id: string; kind: TxKind; description: string; amount_cents: number; date: string;
  category_id: string | null; account_id: string; to_account_id: string | null;
  notes: string; created_at?: string;
};
export type Investment = { id: string; name: string; type: string; institution: string; yield_info: string; notes: string };
export type EventKind = "aporte" | "resgate" | "valor";
export type InvEvent = {
  id: string; investment_id: string; kind: EventKind; amount_cents: number; date: string;
  account_id: string | null; created_at?: string;
};
export type Data = {
  accounts: Account[]; categories: Category[]; transactions: Transaction[];
  investments: Investment[]; investment_events: InvEvent[];
};
