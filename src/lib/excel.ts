import { listAllOrdersWithItems, listProducts, listUsers } from "./repo";
import { spreadsheetSafe } from "./security";
import { formatDateShort } from "./format";
import { generateCSV, generateCSVFileName, generateExcelCompatibleCSV } from "./csv";

/**
 * Generate a CSV backup file compatible with Excel
 * Uses CSV with UTF-8 BOM for Excel compatibility
 */
export async function buildWorkbookBuffer(): Promise<Uint8Array> {
  const products = await listProducts();
  const orders = await listAllOrdersWithItems();
  const allUsers = await listUsers();

  // We'll create multiple CSV files and combine them into a zip-like structure
  // For simplicity, we'll return the main Orders CSV (most commonly used)
  // In a full implementation, you'd create a ZIP with multiple CSV files

  const ordersData = orders.map((order) => {
    const shippingLabel =
      order.fulfillmentMethod === "pickup"
        ? "Store pickup"
        : order.shippingZoneNameEn
        ? `${order.shippingZoneNameEn} · ${order.shippingFeeCents / 100} EGP`
        : `Delivery · ${order.shippingFeeCents === 0 ? "Free" : order.shippingFeeCents / 100 + " EGP"}`;

    return {
      "Order #": spreadsheetSafe(order.orderNumber),
      "Date": formatDateShort(order.createdAt, "en"),
      "Client": spreadsheetSafe(order.customerName),
      "Email": spreadsheetSafe(order.userEmail ?? ""),
      "Phone": spreadsheetSafe(order.phone),
      "Address": spreadsheetSafe(order.address),
      "Items Count": order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
      "Subtotal (EGP)": order.subtotalCents / 100,
      "Shipping (EGP)": order.shippingFeeCents / 100,
      "Discount (EGP)": order.discountCents / 100,
      "Discount Reason": spreadsheetSafe(order.discountReason ?? ""),
      "Total (EGP)": order.totalCents / 100,
      "Fulfillment": order.fulfillmentMethod === "pickup" ? "Store pickup" : "Delivery",
      "Shipping Zone": spreadsheetSafe(order.shippingZoneNameEn ?? ""),
      "Payment Method": order.paymentMethod === "instapay" ? "InstaPay" : "Cash on delivery",
      "Payment Status": spreadsheetSafe(order.paymentStatus),
      "Order Status": spreadsheetSafe(order.status),
      "Transaction Ref": spreadsheetSafe(order.transactionRef ?? ""),
      "Receipt": order.receiptPath ? "Secured — access via Admin Dashboard" : "",
      "Notes": spreadsheetSafe(order.notes ?? ""),
      "Language": order.language.toUpperCase(),
    };
  });

  // Generate CSV with UTF-8 BOM for Excel compatibility
  return generateExcelCompatibleCSV(ordersData);
}

/**
 * Generate full backup as multiple CSV files (for future ZIP implementation)
 */
export async function buildFullBackupData(): Promise<Record<string, Uint8Array>> {
  const products = await listProducts();
  const orders = await listAllOrdersWithItems();
  const allUsers = await listUsers();

  // Inventory CSV
  const inventoryData = products.map((product) => ({
    "Product ID": spreadsheetSafe(product.id),
    "Title EN": spreadsheetSafe(product.titleEn),
    "Title AR": spreadsheetSafe(product.titleAr),
    "Category": spreadsheetSafe(product.category),
    "Price (EGP)": product.priceCents / 100,
    "Stock": product.stock,
    "Active": product.active ? "Yes" : "No",
    "Image": spreadsheetSafe(product.imageUrl),
    "Created": formatDateShort(product.createdAt, "en"),
    "Updated": formatDateShort(product.updatedAt, "en"),
  }));

  // Orders CSV
  const ordersData = orders.map((order) => {
    const shippingLabel =
      order.fulfillmentMethod === "pickup"
        ? "Store pickup"
        : order.shippingZoneNameEn
        ? `${order.shippingZoneNameEn} · ${order.shippingFeeCents / 100} EGP`
        : `Delivery · ${order.shippingFeeCents === 0 ? "Free" : order.shippingFeeCents / 100 + " EGP"}`;

    return {
      "Order #": spreadsheetSafe(order.orderNumber),
      "Date": formatDateShort(order.createdAt, "en"),
      "Client": spreadsheetSafe(order.customerName),
      "Email": spreadsheetSafe(order.userEmail ?? ""),
      "Phone": spreadsheetSafe(order.phone),
      "Address": spreadsheetSafe(order.address),
      "Items Count": order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
      "Subtotal (EGP)": order.subtotalCents / 100,
      "Shipping (EGP)": order.shippingFeeCents / 100,
      "Discount (EGP)": order.discountCents / 100,
      "Discount Reason": spreadsheetSafe(order.discountReason ?? ""),
      "Total (EGP)": order.totalCents / 100,
      "Fulfillment": order.fulfillmentMethod === "pickup" ? "Store pickup" : "Delivery",
      "Shipping Zone": spreadsheetSafe(order.shippingZoneNameEn ?? ""),
      "Payment Method": order.paymentMethod === "instapay" ? "InstaPay" : "Cash on delivery",
      "Payment Status": spreadsheetSafe(order.paymentStatus),
      "Order Status": spreadsheetSafe(order.status),
      "Transaction Ref": spreadsheetSafe(order.transactionRef ?? ""),
      "Receipt": order.receiptPath ? "Secured — access via Admin Dashboard" : "",
      "Notes": spreadsheetSafe(order.notes ?? ""),
      "Language": order.language.toUpperCase(),
    };
  });

  // Order Items CSV
  const itemsData: Record<string, string | number>[] = [];
  for (const order of orders) {
    for (const item of order.items ?? []) {
      itemsData.push({
        "Order #": spreadsheetSafe(order.orderNumber),
        "Title EN": spreadsheetSafe(item.titleEn),
        "Title AR": spreadsheetSafe(item.titleAr),
        "Unit Price (EGP)": item.unitPriceCents / 100,
        "Qty": item.quantity,
        "Line Total (EGP)": item.lineTotalCents / 100,
      });
    }
  }

  // Users CSV
  const usersData = (await listUsers()).map((user) => ({
    "User ID": spreadsheetSafe(user.id),
    "Name": spreadsheetSafe(user.name),
    "Email": spreadsheetSafe(user.email),
    "Phone": spreadsheetSafe(user.phone ?? ""),
    "Role": user.role,
    "Language": user.language.toUpperCase(),
    "Sign-in method": user.provider,
    "Joined": formatDateShort(user.createdAt, "en"),
  }));

  // Generate all CSVs
  const timestamp = new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);

  return {
    [`inventory-${timestamp}.csv`]: generateExcelCompatibleCSV(inventoryData),
    [`orders-${timestamp}.csv`]: generateExcelCompatibleCSV(ordersData),
    [`order-items-${timestamp}.csv`]: generateExcelCompatibleCSV(itemsData),
    [`users-${timestamp}.csv`]: generateExcelCompatibleCSV(usersData),
  };
}

export function backupFilename(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `hiking-camel-backup-${yyyy}-${mm}-${dd}.csv`;
}