// 📄 Bot kaynak metni (testler ve check.mjs kilitleri için): bot/run.mjs 2026-12-13'te katmanlı konu modüllerine bölündü
// (ileti < analiz < tara < trader < kayit < ozet < komut < run). Metin aramaları hepsinin birleşiminde yapılır; dosya yoksa hata verir.
import { readFileSync } from "node:fs";
export const BOT_MODULLER = ["run", "ileti", "analiz", "tara", "trader", "kayit", "ozet", "komut"];
export const botKaynak = () => BOT_MODULLER.map(m => readFileSync(new URL(`./${m}.mjs`, import.meta.url), "utf8")).join("\n");
