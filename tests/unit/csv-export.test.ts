import { expect, test } from "@jest/globals";
import { escapeCsvField } from "@/lib/utils";

test.each(["=8", "+62", "-3", "@Taman", "  =8", "＝8", "\u200b=8", "\nKantor", "\rKantor", "\tKantor"])(
  "menyimpan awalan sensitif dalam sel teks %j",
  (value) => expect(escapeCsvField(value)).toBe(`"\t${value}"`),
);

test("mempertahankan angka, sel kosong, tanda kutip dan pemisah dalam teks biasa", () => {
  expect([-1200, "-", null, 'Kantor "Unit A", Yogyakarta'].map(escapeCsvField).join(","))
    .toBe('"-1200","-","","Kantor ""Unit A"", Yogyakarta"');
});
