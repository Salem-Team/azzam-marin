import "@/lib/test-support/install-local-storage";
import { listStockBalances, listStockMovements } from "@/lib/inventory-stock-store";
console.log(listStockBalances().length, listStockMovements().length);
