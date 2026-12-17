import "./setup";
import { listCashboxes } from "@/lib/cashboxes-store";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCustomers } from "@/lib/customers-store";
import { listWarehouses } from "@/lib/warehouses-store";
console.log(listCashboxes().map(c=>[c.code,c.currency,c.balance,c.movements.length]), listBankAccounts().map(c=>[c.code,c.currency,c.balance]), listCustomers().map(c=>[c.code,c.nameEn, (c as any).balance]), listWarehouses().map(w=>[w.code,w.status]));
