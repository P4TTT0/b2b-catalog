import { readFileSync } from "node:fs";
import path from "node:path";

import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

import { formatCuit } from "@/clients/cuit";

import { fillerRowCount } from "./noteRows";
import {
  formatSentDate,
  formatSentTime,
  plural,
  type Order,
  type OrderLine,
} from "./order";

type Contact = { email: string; phone: string };

// Read from disk by react-pdf; next.config.ts includes the folder in the server bundle.
const ASSETS = path.join(process.cwd(), "src/orders/note");

Font.register({
  family: "Instrument Sans",
  fonts: [
    { src: path.join(ASSETS, "fonts/instrument-sans-latin-400-normal.woff") },
    {
      src: path.join(ASSETS, "fonts/instrument-sans-latin-700-normal.woff"),
      fontWeight: 700,
    },
  ],
});

// Only a long word (a code with no hyphen or space to break at) may split mid-word; the rest keeps whole words.
Font.registerHyphenationCallback((word) =>
  word.length > 12 ? (word.match(/.{1,6}/g) ?? [word]) : [word],
);

// As bytes: a Windows path in `src` is taken for a URL and the image is skipped.
const LOGO = readFileSync(path.join(ASSETS, "logo.png"));

const NAVY = "#0A2463";
const INK = "#0A1A3F";
const MUTED = "#4A5578";
const RULE = "#C9D2E6";
const ROW_HEIGHT = 20.25;

// Sizes are the mockup's pixels at 0.75 (A4 at 794 px wide is 595 pt).
const styles = StyleSheet.create({
  page: {
    fontFamily: "Instrument Sans",
    fontSize: 11.25,
    color: INK,
    paddingTop: 30,
    paddingHorizontal: 30,
    paddingBottom: 56,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 9,
    borderBottomWidth: 1.5,
    borderBottomColor: NAVY,
  },
  logo: { width: 72, height: 70 },
  headColumn: { height: 57, justifyContent: "space-between" },
  headMiddle: { flex: 1 },
  headRight: { alignItems: "flex-end" },
  title: { fontSize: 16.5, fontWeight: 700, color: NAVY },
  tagline: {
    fontSize: 8.25,
    fontWeight: 700,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: MUTED,
  },
  small: { fontSize: 10.5 },
  muted: { fontSize: 10.5, color: MUTED },
  deliveryRow: { flexDirection: "row", alignItems: "flex-end", gap: 4.5 },
  deliveryBlank: {
    width: 72,
    height: 10.5,
    borderBottomWidth: 0.75,
    borderBottomColor: INK,
  },
  client: {
    backgroundColor: "#F3F7FF",
    borderBottomWidth: 1.1,
    borderBottomColor: NAVY,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  clientRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 7.5,
    paddingVertical: 4.5,
  },
  clientRule: { borderBottomWidth: 0.75, borderBottomColor: "#DCE3F2" },
  clientLabel: {
    width: 78,
    fontSize: 8.25,
    fontWeight: 700,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: MUTED,
  },
  clientValue: { flex: 1, minHeight: 15 },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    height: 22.5,
    marginTop: 10.5,
    borderTopWidth: 1.1,
    borderBottomWidth: 1.1,
    borderColor: NAVY,
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: 0.5,
    color: NAVY,
  },
  row: {
    flexDirection: "row",
    minHeight: ROW_HEIGHT,
    borderBottomWidth: 0.75,
    borderBottomColor: RULE,
  },
  cellCode: { width: 63, paddingHorizontal: 6, paddingVertical: 3.5 },
  cellQuantity: {
    width: 40.5,
    paddingHorizontal: 6,
    paddingVertical: 3.5,
    textAlign: "right",
  },
  cellDescription: { flex: 1, paddingHorizontal: 9, paddingVertical: 3.5 },
  bold: { fontWeight: 700 },
  footer: {
    position: "absolute",
    left: 30,
    right: 30,
    bottom: 30,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 4.5,
    borderTopWidth: 0.75,
    borderTopColor: RULE,
    fontSize: 9,
    color: MUTED,
  },
});

const description = ({ name, variant }: OrderLine) =>
  variant ? `${name} · ${variant}` : name;

function Row({
  code,
  quantity,
  text,
  striped,
}: {
  code?: string;
  quantity?: number;
  text?: string;
  striped: boolean;
}) {
  return (
    <View
      wrap={false}
      style={[styles.row, striped ? { backgroundColor: "#F5F7FC" } : {}]}
    >
      <Text style={[styles.cellCode, styles.bold]}>{code}</Text>
      <Text style={styles.cellQuantity}>{quantity}</Text>
      <Text style={styles.cellDescription}>{text}</Text>
    </View>
  );
}

// The order as a note on A4, with no prices: what the distributor prints, ticks off and adds to by hand. The contact is
// the site settings' email and phone, passed in so drawing the note never reads the database.
function OrderNote({ order, contact }: { order: Order; contact: Contact }) {
  const { client, lines } = order;
  const texts = lines.map(description);
  const filler = fillerRowCount(texts, order.note);
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const sentDate = formatSentDate(order.sentAt);

  const clientRows = [
    [
      "Cliente",
      `${client.storeName} · ${client.businessName} · CUIT ${formatCuit(client.taxId)}`,
    ],
    ["Domicilio", `${client.address}, ${client.city} (${client.postalCode})`],
    ["Contacto", `${client.contactName} · ${client.phone}`],
    // Its rows are reserved in fillerRowCount.
    ...(order.note ? [["Aclaraciones", order.note]] : []),
  ];

  return (
    <Document
      title={`Nota de pedido ${sentDate}`}
      author="Distribuidora Lionel"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.head}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image is not an <img>; it has no alt. */}
          <Image src={{ data: LOGO, format: "png" }} style={styles.logo} />
          <View style={[styles.headColumn, styles.headMiddle]}>
            <Text style={styles.title}>Distribuidora Lionel</Text>
            <Text style={styles.tagline}>
              Mayorista de artículos de librería
            </Text>
            <Text style={styles.small}>
              Cel. {contact.phone} · {contact.email}
            </Text>
          </View>
          <View style={[styles.headColumn, styles.headRight]}>
            <Text style={styles.title}>Nota de pedido</Text>
            <Text style={styles.muted}>
              Fecha{" "}
              <Text style={[styles.bold, { color: INK }]}>{sentDate}</Text>
            </Text>
            <View style={styles.deliveryRow}>
              <Text style={styles.muted}>Entrega</Text>
              <View style={styles.deliveryBlank} />
            </View>
          </View>
        </View>

        <View style={styles.client}>
          {clientRows.map(([label, value], index) => (
            <View
              key={label}
              style={[
                styles.clientRow,
                index < clientRows.length - 1 ? styles.clientRule : {},
              ]}
            >
              <Text style={styles.clientLabel}>{label}</Text>
              <Text style={styles.clientValue}>{value}</Text>
            </View>
          ))}
        </View>

        {/* Fixed: repeats on every page. */}
        <View fixed style={styles.tableHead}>
          <Text style={styles.cellCode}>CÓD.</Text>
          <Text style={styles.cellQuantity}>CANT.</Text>
          <Text style={styles.cellDescription}>DESCRIPCIÓN</Text>
        </View>
        {lines.map((line, index) => (
          <Row
            key={`${line.code} ${line.variant ?? ""}`}
            code={line.code}
            quantity={line.quantity}
            text={texts[index]}
            striped={index % 2 === 1}
          />
        ))}
        {Array.from({ length: filler }, (_, index) => (
          <Row key={index} striped={(lines.length + index) % 2 === 1} />
        ))}

        <View fixed style={styles.footer}>
          <Text>
            Pedido web enviado el {sentDate} a las{" "}
            {formatSentTime(order.sentAt)}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${plural(lines.length, "renglón", "renglones")} · ${plural(units, "unidad", "unidades")} · Página ${pageNumber} de ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

export function renderOrderNote(order: Order, contact: Contact) {
  return renderToBuffer(<OrderNote order={order} contact={contact} />);
}
