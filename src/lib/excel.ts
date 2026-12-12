import ExcelJS from "exceljs";
import { listAllOrdersWithItems, listProducts, listUsers } from "./repo";
import { spreadsheetSafe } from "./security";
import { formatDateShort } from "./format";

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF3A462B" },
};

const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFF7F4EC" },
  size: 11,
  name: "Calibri",
};

function styleSheet(worksheet: ExcelJS.Worksheet) {
  const header = worksheet.getRow(1);
  header.height = 22;
  header.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = { bottom: { style: "thin", color: { argb: "FFC29B6B" } } };
  });
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  if (worksheet.columnCount > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: worksheet.columnCount },
    };
  }
}

function setWidths(worksheet: ExcelJS.Worksheet, widths: number[]) {
  widths.forEach((width, index) => {
    worksheet.getColumn(index + 1).width = width;
  });
}

function addSheetTitle(worksheet: ExcelJS.Worksheet, title: string, subtitle: string) {
  worksheet.views = [{ rightToLeft: true, state: "frozen", ySplit: 1 }];
  worksheet.headerFooter.oddHeader = title;
  worksheet.headerFooter.oddFooter = subtitle;
}

export async function buildWorkbookBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Hiking Camel";
  workbook.lastModifiedBy = "Hiking Camel Admin";
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.subject = "Hiking Camel full store backup";
  workbook.title = `Hiking Camel backup — ${formatDateShort(new Date().toISOString(), "en")}`;
  workbook.description = "Bilingual inventory, orders, order items and users backup.";

  const products = await listProducts();
  const orders = await listAllOrdersWithItems();
  const allUsers = await listUsers();

  const inventory = workbook.addWorksheet("Inventory", {
    properties: { defaultRowHeight: 18 },
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });
  addSheetTitle(inventory, "Hiking Camel — Inventory", "UTF-8 bilingual backup");
  inventory.addRow([
    "Product ID",
    "Title EN",
    "Title AR",
    "Category",
    "Price (EGP)",
    "Stock",
    "Active",
    "Image",
    "Created",
    "Updated",
  ]);
  for (const product of products) {
    inventory.addRow([
      spreadsheetSafe(product.id),
      spreadsheetSafe(product.titleEn),
      spreadsheetSafe(product.titleAr),
      spreadsheetSafe(product.category),
      product.priceCents / 100,
      product.stock,
      product.active ? "Yes" : "No",
      spreadsheetSafe(product.imageUrl),
      formatDateShort(product.createdAt, "en"),
      formatDateShort(product.updatedAt, "en"),
    ]);
  }
  setWidths(inventory, [14, 34, 34, 14, 13, 9, 9, 32, 16, 16]);
  styleSheet(inventory);

  const orderSheet = workbook.addWorksheet("Orders", {
    properties: { defaultRowHeight: 18 },
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });
  addSheetTitle(orderSheet, "Hiking Camel — Orders", "UTF-8 bilingual backup");
  orderSheet.addRow([
    "Order #",
    "Date",
    "Client",
    "Email",
    "Phone",
    "Address",
    "Items",
    "Subtotal (EGP)",
    "Shipping (EGP)",
    "Discount (EGP)",
    "Discount Reason",
    "Total (EGP)",
    "Fulfillment",
    "Shipping Zone",
    "Payment Method",
    "Payment Status",
    "Order Status",
    "Transaction Ref",
    "Receipt Image Link",
    "Notes",
    "Language",
  ]);
  for (const order of orders) {
    const shippingLabel =
      order.fulfillmentMethod === "pickup"
        ? "Store pickup"
        : order.shippingZoneNameEn
          ? `${order.shippingZoneNameEn} · ${order.shippingFeeCents / 100} EGP`
          : `Delivery · ${order.shippingFeeCents === 0 ? "Free" : order.shippingFeeCents / 100 + " EGP"}`;
    orderSheet.addRow([
      spreadsheetSafe(order.orderNumber),
      formatDateShort(order.createdAt, "en"),
      spreadsheetSafe(order.customerName),
      spreadsheetSafe(order.userEmail ?? ""),
      spreadsheetSafe(order.phone),
      spreadsheetSafe(order.address),
      order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
      order.subtotalCents / 100,
      order.shippingFeeCents / 100,
      order.discountCents / 100,
      spreadsheetSafe(order.discountReason ?? ""),
      order.totalCents / 100,
      order.fulfillmentMethod === "pickup" ? "Store pickup" : "Delivery",
      spreadsheetSafe(order.shippingZoneNameEn ?? ""),
      order.paymentMethod === "instapay" ? "InstaPay" : "Cash on delivery",
      spreadsheetSafe(order.paymentStatus),
      spreadsheetSafe(order.status),
      spreadsheetSafe(order.transactionRef ?? ""),
      order.receiptPath ? "Secured — access via Admin Dashboard" : "",
      spreadsheetSafe(order.notes ?? ""),
      order.language.toUpperCase(),
    ]);
  }
  setWidths(orderSheet, [21, 15, 24, 30, 16, 40, 8, 12, 12, 12, 14, 12, 12, 14, 17, 20, 22, 18, 34, 34, 10]);
  styleSheet(orderSheet);

  const items = workbook.addWorksheet("Order Items", {
    properties: { defaultRowHeight: 18 },
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });
  addSheetTitle(items, "Hiking Camel — Order Items", "Line-level order details");
  items.addRow(["Order #", "Title EN", "Title AR", "Unit Price (EGP)", "Qty", "Line Total (EGP)"]);
  for (const order of orders) {
    for (const item of order.items ?? []) {
      items.addRow([
        spreadsheetSafe(order.orderNumber),
        spreadsheetSafe(item.titleEn),
        spreadsheetSafe(item.titleAr),
        item.unitPriceCents / 100,
        item.quantity,
        item.lineTotalCents / 100,
      ]);
    }
  }
  setWidths(items, [21, 36, 36, 16, 8, 16]);
  styleSheet(items);

  const users = workbook.addWorksheet("Users", {
    properties: { defaultRowHeight: 18 },
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });
  addSheetTitle(users, "Hiking Camel — Users", "Client and admin accounts (no passwords included)");
  users.addRow(["User ID", "Name", "Email", "Phone", "Role", "Language", "Sign-in method", "Joined"]);
  for (const user of allUsers) {
    users.addRow([
      spreadsheetSafe(user.id),
      spreadsheetSafe(user.name),
      spreadsheetSafe(user.email),
      spreadsheetSafe(user.phone ?? ""),
      user.role,
      user.language.toUpperCase(),
      user.provider,
      formatDateShort(user.createdAt, "en"),
    ]);
  }
  setWidths(users, [38, 26, 32, 16, 10, 10, 14, 16]);
  styleSheet(users);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function backupFilename(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `hiking-camel-backup-${yyyy}-${mm}-${dd}.xlsx`;
}
