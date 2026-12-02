import { decodeCp850 } from "./cp850";

// Reader for the dBase III files of Ventas 32. It only reads the fields it is asked for, and it refuses a file whose
// structure is not the expected one: a changed layout or a copy torn while Ventas 32 was writing must stop the sync. Text is code page 850.
// Something wrong with what was uploaded: the sync answers 422 and records the reason.
export class UploadError extends Error {}

export class DbfError extends UploadError {}

type FieldSpec = { type: "C" | "N" | "D" | "L"; length: number };

const DBASE_III = 0x03;
const DELETED = 0x2a;
const FIELDS_END = 0x0d;
const FILE_END = 0x1a;
const DESCRIPTOR_SIZE = 32;

type Field = FieldSpec & { name: string; offset: number };

// Returns the live records (deleted ones are skipped) with the requested fields as trimmed text.
export function parseDbf<Name extends string>(
  bytes: Uint8Array,
  wanted: Record<Name, FieldSpec>,
): Record<Name, string>[] {
  if (bytes.length < DESCRIPTOR_SIZE + 1) throw new DbfError("Not a DBF file");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] !== DBASE_III) {
    throw new DbfError(`Unexpected DBF version ${bytes[0]}`);
  }
  const count = view.getUint32(4, true);
  const headerLength = view.getUint16(8, true);
  const recordLength = view.getUint16(10, true);

  const expected = headerLength + count * recordLength;
  const hasEndMark = bytes.length === expected + 1;
  if (
    (bytes.length !== expected && !hasEndMark) ||
    (hasEndMark && bytes[expected] !== FILE_END)
  ) {
    throw new DbfError("File size does not match its header: incomplete copy");
  }

  const fields = new Map<string, Field>();
  let offset = 1; // the first byte of each record is the deletion mark
  for (
    let at = DESCRIPTOR_SIZE;
    bytes[at] !== FIELDS_END;
    at += DESCRIPTOR_SIZE
  ) {
    if (at + DESCRIPTOR_SIZE > headerLength) {
      throw new DbfError("Field list does not end inside the header");
    }
    const nameBytes = bytes.subarray(at, at + 11);
    const end = nameBytes.indexOf(0);
    const name = String.fromCharCode(
      ...(end < 0 ? nameBytes : nameBytes.subarray(0, end)),
    );
    const length = bytes[at + 16];
    fields.set(name, {
      name,
      type: String.fromCharCode(bytes[at + 11]) as Field["type"],
      length,
      offset,
    });
    offset += length;
  }
  if (offset !== recordLength) {
    throw new DbfError("Field lengths do not add up to the record length");
  }

  const selected = (Object.entries(wanted) as [Name, FieldSpec][]).map(
    ([name, spec]) => {
      const field = fields.get(name);
      if (!field) throw new DbfError(`Missing field ${name}`);
      if (field.type !== spec.type || field.length !== spec.length) {
        throw new DbfError(
          `Field ${name} is ${field.type}(${field.length}), expected ${spec.type}(${spec.length})`,
        );
      }
      return [name, field] as const;
    },
  );

  const records: Record<Name, string>[] = [];
  for (let i = 0; i < count; i++) {
    const start = headerLength + i * recordLength;
    if (bytes[start] === DELETED) continue;
    const record = {} as Record<Name, string>;
    for (const [name, field] of selected) {
      const from = start + field.offset;
      record[name] = decodeCp850(
        bytes.subarray(from, from + field.length),
      ).trim();
    }
    records.push(record);
  }
  return records;
}
