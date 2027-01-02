// Ilova va bot uchun umumiy tarjimalar. Manba til: o‘zbek (lotin).
// O‘zbek (kirill) matnlari lotin matndan avtomatik transliteratsiya qilinadi.

export const LANG_IDS = ['uz', 'uz-cyrl', 'ru', 'en'] as const;
export type Lang = (typeof LANG_IDS)[number];
export const THEME_IDS = ['auto', 'light', 'dark', 'emerald', 'gold'] as const;
export type Theme = (typeof THEME_IDS)[number];

export const LANG_NAMES: Record<Lang, string> = { uz: 'O‘zbekcha', 'uz-cyrl': 'Ўзбекча', ru: 'Русский', en: 'English' };
export const DEFAULT_LANG: Lang = 'uz';

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANG_IDS as readonly string[]).includes(v);
export const isTheme = (v: unknown): v is Theme => typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);

/** Telegram language_code dan tilni taxmin qiladi. */
export function langFromTelegram(code?: string | null): Lang {
  const c = (code ?? '').toLowerCase();
  if (c.startsWith('ru')) return 'ru';
  if (c.startsWith('en')) return 'en';
  return 'uz';
}

// ---------- Lotin → kirill ----------
const CYR: Record<string, string> = {
  a: 'а', b: 'б', c: 'ц', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н',
  o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'й', z: 'з',
};
const APOS = /[‘’ʻʼ'`]/;
const isLetter = (c: string) => /\p{L}/u.test(c);

function convert(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], low = ch.toLowerCase(), up = ch !== low;
    const nx = (s[i + 1] ?? '').toLowerCase();
    const put = (c: string) => { out += up ? c.toUpperCase() : c; };
    if ((low === 'o' || low === 'g') && APOS.test(s[i + 1] ?? '')) { put(low === 'o' ? 'ў' : 'ғ'); i++; continue; }
    if (low === 's' && nx === 'h') { put('ш'); i++; continue; }
    if (low === 'c' && nx === 'h') { put('ч'); i++; continue; }
    if (low === 'y' && (nx === 'o' || nx === 'u' || nx === 'a' || nx === 'e')) {
      put({ o: 'ё', u: 'ю', a: 'я', e: 'е' }[nx]!); i++; continue;
    }
    if (low === 'e') { put(isLetter(s[i - 1] ?? '') ? 'е' : 'э'); continue; }
    if (APOS.test(ch)) {   // tutuq belgisi: harflar orasida ъ
      if (isLetter(s[i - 1] ?? '') && isLetter(s[i + 1] ?? '')) out += 'ъ'; else out += ch;
      continue;
    }
    out += CYR[low] !== undefined ? (up ? CYR[low].toUpperCase() : CYR[low]) : ch;
  }
  return out;
}
/** {o‘rinbosar}, /buyruq, @nom, URL va bosh harfli qisqartmalar (USD, CSV) o‘zgarmaydi. */
const KEEP = /\{[^}]*\}|(?<![\p{L}\d])[/@]\w+|https?:\/\/\S+|\b[A-Z][A-Z\d]+\b/gu;
export function toCyrillic(text: string): string {
  let out = '', last = 0;
  for (const m of text.matchAll(KEEP)) {
    out += convert(text.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
  }
  return out + convert(text.slice(last));
}

// ---------- Lug‘at ----------
const uz = {
  'store.title': 'Tejamkor do‘koni', 'store.search': 'Modullarni qidirish', 'store.cat.all': 'Hammasi', 'store.cat.save': 'Tejash', 'store.cat.plan': 'Rejalashtirish', 'store.cat.report': 'Hisobot', 'store.mine': 'Mening modullarim', 'store.all': 'Barcha modullar', 'store.none': 'Hech narsa topilmadi', 'store.open': 'Ochish', 'store.activate': 'Faollashtirish', 'store.locked': 'Qulflangan', 'store.unlock': 'Kod bilan ochish', 'store.enter': 'Ichiga kirish', 'store.active': 'Faol', 'store.inactive': 'Faollashtirilmagan', 'store.version': 'Versiya', 'store.status': 'Holat', 'store.about': 'Tavsif', 'store.features': 'Imkoniyatlar', 'store.preview': 'Ko‘rinishi', 'store.sample': 'Namuna ma’lumotlar', 'store.lockedBanner': 'Modullarni ochish uchun kirish kerak. Barcha modullar bitta to‘lov bilan ochiladi.', 'store.badge.core': 'Asosiy', 'store.badge.new': 'Yangi', 'store.badge.rec': 'Tavsiya', 'store.back': 'Orqaga', 'store.settings': 'Sozlamalar', 'store.coreOn': 'Asosiy modul, doim faol', 'store.lockedNote': 'Bu modul qulflangan. To‘lov qiling yoki kirish kodini kiriting.', 'res.thisMonth': 'Shu oy tejalgan: {v}', 'res.how': 'Har daromaddan belgilangan foiz avtomatik jamg‘armaga o‘tadi. Bazaviy oydan ortiq tushgan qismdan qo‘shimcha ulush ham ajratiladi.', 'res.presets': 'Tez tanlash', 'rep.hint': 'Fayl Telegram chatingizga yuboriladi.', 'cal.title': 'Oy kalendari', 'cmd.apps': 'Modullar katalogi', 'bot.apps': 'Modullar katalogi. Kerakli modulni to‘g‘ridan-to‘g‘ri oching:', 'bot.appsUnknown': 'Bunday modul yo‘q. Ro‘yxat: /apps',
  'tab.home': 'Asosiy', 'tab.history': 'Yozuvlar', 'tab.goals': 'Maqsadlar', 'tab.stats': 'Tahlil', 'tab.settings': 'Sozlama',
  'notice.demo': 'Demo rejim: ma’lumot faqat shu qurilmada.',
  'notice.offline': 'Aloqa yo‘q. O‘zgarishlar qurilmada turibdi, keyin yuboriladi.',
  'notice.auth': 'Sessiya eskirgan. Ilovani yopib, qayta oching.',
  'notice.locked': 'Kirish yopilgan. Ilovani qayta oching.',
  'loading': 'Yuklanmoqda…',
  'unit.sum': 'so‘m', 'close': 'Yopish', 'save': 'Saqlash', 'delete': 'O‘chirish',

  'dash.balance': 'sof qoldiq', 'dash.wallet': 'Hamyonda jami: {v}',
  'dash.income': 'Daromad', 'dash.expense': 'Chiqim', 'dash.saving': 'Tejash', 'dash.rate': 'Tejash ko‘rsatkichi:',
  'btn.income': '+ Daromad', 'btn.expense': '− Chiqim', 'btn.toSaving': 'Tejashga o‘tkazish',
  'dash.baseTitle': 'Bazaviy oy bilan solishtirish',
  'dash.baseEmpty': 'Birinchi to‘liq oydan keyin me’yor paydo bo‘ladi. Hozir sozlamalardan qo‘lda kiritish ham mumkin.',
  'dash.norm': 'me’yor {v}',
  'msg.good': 'Yaxshi oy! Ortig‘ining bir qismi zaxiraga borsa, sust oylar yengil o‘tadi.',
  'msg.mid': 'Oy hali davom etyapti. Tushum bir tekis kelmasligi tabiiy.',
  'msg.low': 'Bu oy sustroq. Bu normal holat: yostiqcha aynan shunday paytlar uchun.',
  'dash.leftoverOf': '{m} qoldig‘i', 'dash.leftoverFree': '{v} erkin turibdi.', 'dash.sweep': 'Jamg‘armaga o‘tkazish',
  'dash.notes': 'Eslatmalar',

  'hist.list': 'Yozuvlar', 'hist.recurring': 'Doimiy', 'hist.search': 'Kategoriya, teg yoki izoh bo‘yicha qidirish',
  'hist.none': 'Hozircha yozuv yo‘q.', 'hist.more': 'Yana ko‘rsatish',
  'hist.confirmDelete': 'Yozuv o‘chirilsinmi? Unga bog‘liq avto-tejash ham o‘chadi.',
  'hist.thisMonth': 'Shu oy', 'hist.recEmpty': 'Ijara, aloqa yoki kutilayotgan tushumni qo‘shing.',
  'rec.income': 'Tushum', 'rec.bill': 'To‘lov', 'rec.day': '{d}-kun', 'rec.done': '✓ Bajarildi',
  'rec.came': 'Keldi', 'rec.paid': 'To‘landi', 'rec.confirmRemove': '“{t}” ro‘yxatdan o‘chirilsinmi?',
  'hist.add': '+ Qo‘shish', 'hist.recHint': '“Keldi” bosilganda tejash qoidalari avtomatik qo‘llanadi.',

  'goal.cushion': 'Moliyaviy yostiqcha', 'goal.cushionSize': 'Yostiqcha hajmi (o‘zgartirish uchun yozing)',
  'goal.withdrawFirst': 'Avval jamg‘armadagi pulni yechib oling.', 'goal.confirmDelete': '“{n}” o‘chirilsinmi?',
  'goal.new': '+ Yangi maqsad', 'goal.transfer': 'Pul o‘tkazish yoki yechish',

  'an.six': '6 oylik dinamika', 'an.cats': 'Chiqim kategoriyalari', 'an.noExpense': 'Bu oyda chiqim yozilmagan.',

  'sh.amount': 'Summa', 'sh.newIncome': 'Yangi daromad', 'sh.newExpense': 'Yangi chiqim',
  'sh.tags': 'Teglar (masalan: mijoz, uy)', 'sh.note': 'Izoh', 'sh.date': 'Sana',
  'sh.autoSave': '{v} jamg‘armaga o‘tsin', 'sh.bonus': 'Yaxshi oy bonusi: {v}',
  'sh.saving': 'Jamg‘arma', 'sh.out': 'Yechib olish', 'sh.goal': 'Maqsad', 'sh.tooMuch': 'Bu maqsadda {v} bor.',
  'sh.recTitle': 'Doimiy to‘lov yoki tushum', 'sh.recName': 'Nomi (masalan: Ijara)', 'sh.category': 'Kategoriya',
  'sh.day': 'Har oyning nechanchi kuni (1–31)', 'sh.goalTitle': 'Yangi maqsad', 'sh.goalName': 'Nomi (masalan: Noutbuk)',

  'set.language': 'Til', 'set.theme': 'Mavzu',
  'theme.auto': 'Telegram (avto)', 'theme.light': 'Yorug‘', 'theme.dark': 'Qorong‘i',
  'theme.emerald': 'Yashil moliya', 'theme.gold': 'Tungi tilla',
  'set.currency': 'Valyuta', 'set.rate': '1 USD necha so‘m (yangi yozuvlar uchun)', 'set.rubRate': '1 rubl necha so‘m (yangi yozuvlar uchun)', 'set.autoRate': 'Markaziy bank kursi (avto)', 'set.autoInfo': '1 USD = {usd} so‘m · 1 ₽ = {rub} so‘m · {date}', 'set.rules': 'Tejash qoidalari',
  'set.percent': 'Har kirimdan, %', 'set.bonus': 'Bazadan ortiq qismdan (yaxshi oy), %',
  'set.baseQ': 'Bazaviy oy qanday hisoblansin?', 'set.avg': 'O‘rtacha', 'set.min': 'Minimal', 'set.manual': 'Qo‘lda',
  'set.norm': 'Me’yor ({c})', 'set.remind': 'Eslatmalar (bot orqali, 19:00)',
  'set.rIncome': 'Kirimni yozish', 'set.rBills': 'Majburiy to‘lovlar', 'set.rMonth': 'Oy yakuni',
  'set.data': 'Ma’lumotlar', 'set.csv': 'CSV eksport', 'set.json': 'JSON eksport', 'set.restore': 'JSON nusxadan tiklash',
  'set.demo': 'Namuna ma’lumot yuklash', 'set.wipe': 'Hammasini o‘chirish',
  'set.sent': 'Fayl bot chatiga yuborildi.', 'set.notSent': 'Yuborilmadi. Botga /start bosib, qayta urinib ko‘ring.',
  'set.restored': 'Tiklandi.', 'set.badFile': 'Fayl mos kelmadi.',
  'set.confirmRestore': 'Hozirgi ma’lumotlar fayldagisi bilan almashtirilsinmi?',
  'set.confirmWipe': 'Barcha ma’lumotlar o‘chirilsinmi? Buni qaytarib bo‘lmaydi.',

  'rem.overdue': 'muddati o‘tdi', 'rem.today': 'bugun', 'rem.inDays': '{n} kundan keyin',
  'rem.bill': '{title}: {v}, {when}.',
  'rem.noIncome': 'Bir haftadan beri kirim yozilmadi. Tushum bo‘lgan bo‘lsa, qo‘shib qo‘ying.',
  'rem.monthLeft': 'Oy yakuni: {v} erkin qoldiq bor. Bir qismini asrab qo‘yamizmi?',
  'rem.monthReview': 'Oy yakuni: sarhisobni ko‘rib chiqing.', 'rem.hello': 'Assalomu alaykum!',

  'gate.title': 'Kirish uchun to‘lov', 'gate.intro': 'Ilovadan foydalanish uchun bir martalik to‘lovni amalga oshiring.',
  'gate.price': 'Narxi', 'gate.card': 'Karta raqami', 'gate.holder': 'Karta egasi',
  'gate.step1': '1. Kartaga {price} o‘tkazing.', 'gate.step2': '2. Chekni (skrinshot) botga yuboring.',
  'gate.step3': '3. Admin tasdiqlagach, bot sizga kirish kodini yuboradi.',
  'gate.openBot': 'Botni ochish', 'gate.copy': 'Nusxa olish', 'gate.copied': 'Nusxa olindi ✓',
  'gate.codePh': 'Kirish kodi', 'gate.enter': 'Kodni kiritish',
  'gate.err.invalid': 'Kod noto‘g‘ri.', 'gate.err.expired': 'Kod muddati tugagan.', 'gate.err.used': 'Kod allaqachon ishlatilgan.',
  'gate.err.revoked': 'Kod bekor qilingan.', 'gate.err.locked': 'Urinishlar ko‘p. Birozdan keyin urinib ko‘ring.',
  'gate.err.net': 'Aloqa xatosi. Qayta urinib ko‘ring.',

  'bot.open': 'Ilovani ochish',
  'bot.welcome': 'Assalomu alaykum! Tejash ilovasiga xush kelibsiz.\nPastdagi tugma orqali oching.',
  'bot.welcomeLocked': 'Assalomu alaykum! Tejash ilovasidan foydalanish uchun avval /pay orqali to‘lov qiling, so‘ng kirish kodini /code bilan kiriting.',
  'bot.help': 'Tejash: o‘zgaruvchan daromadda tejashni yuritish.\n\n/start: ilovani ochish\n/apps: modullar katalogi\n/pay: to‘lov ma’lumotlari\n/code KOD: kirish kodini kiritish\n/status: holatim\n/lang: tilni tanlash\n/theme: mavzuni tanlash\n/share: do‘stlarga ulashish\n/about: ilova haqida\n/help: yordam',
  'bot.intro': 'Tejash: daromadi notekis odamlar uchun tejash yordamchisi.\n\n💡 Har oyni bazaviy oyingiz bilan taqqoslaydi\n💰 Daromad tushganda 10–20% ni o‘zi tejaydi\n🛡 Moliyaviy yostiqchangizni to‘ldiradi\n🌐 4 til va 4 mavzu',
  'bot.about': 'Tejash: daromadi notekis odamlar uchun tejash yordamchisi.\n\nMuammo: ba’zida ko‘p, ba’zida kam topasiz, shuning uchun har oy tejash qiyin.\n\nYechim:\n💡 har oyni bazaviy oyingiz bilan taqqoslaydi\n💰 daromad tushganda 10–20% ni avtomatik tejaydi\n🛡 moliyaviy yostiqchangizni to‘ldiradi\n🌐 4 til (o‘zbek lotin va kirill, rus, ingliz) va 4 mavzu\n\nKirish: /pay orqali kartaga to‘lang, chekni botga yuboring, admin tasdiqlab kod beradi, kodni /code bilan kiriting.\n\nBuyruqlar ro‘yxati: /help',
  'cmd.about': 'Ilova haqida',
  'admin.wipeAsk': 'Barcha foydalanuvchilar ({n} ta) butunlay o‘chiriladi: profil, to‘lov, kod va ilovadagi ma’lumotlari. Siz (admin) qolasiz. Qaytarib bo‘lmaydi. Davom etasizmi?', 'admin.wipeYes': 'Ha, hammasini o‘chirish', 'admin.wipeNo': 'Bekor qilish', 'admin.wipeDone': 'O‘chirildi: {n} ta foydalanuvchi. Faqat admin qoldi.', 'admin.wipeCancel': 'Bekor qilindi. Hech narsa o‘chirilmadi.',
  'bot.helpAdmin': '\n\nAdmin:\n/revoke KOD yoki ID: ruxsatni bekor qilish\n/grant ID: ruxsat berish\n/stats: statistika\n/reset: hamma foydalanuvchini o‘chirish',
  'bot.share': 'Do‘stlaringizga shu havolani yuboring:\n{link}\n\nHar kimning ma’lumoti alohida va faqat o‘zida ko‘rinadi.',
  'bot.shareNoLink': 'Botning havolasini @BotFather orqali bilib oling va do‘stlaringizga yuboring.',
  'bot.pay': 'To‘lov uchun:\n\nKarta: {card}\nEgasi: {holder}\nSumma: {price}\n\nO‘tkazgach, chekni (rasm yoki fayl) shu yerga yuboring.',
  'bot.payFree': 'Hozir to‘lov talab qilinmaydi.', 'bot.hasAccess': 'Sizda ruxsat bor ✅',
  'bot.receiptSent': 'Chek qabul qilindi. Admin tekshirgach, kod yuboriladi.',
  'bot.receiptPending': 'Chekingiz allaqachon tekshirilmoqda. Iltimos, kuting.',
  'bot.receiptType': 'Chekni rasm yoki PDF fayl ko‘rinishida yuboring.',
  'bot.receiptFail': 'Chekni hozir adminga yetkazib bo‘lmadi. Birozdan keyin qayta yuboring.',
  'bot.approved': 'To‘lov tasdiqlandi ✅\n\nKirish kodingiz: {code}\n\nUni shu yerda /code {code} deb yuboring yoki ilovada kiriting. Kod faqat sizga tegishli va {days} kun amal qiladi.',
  'bot.rejected': 'Chek tasdiqlanmadi ❌. To‘g‘ri chek yuborib, qayta urinib ko‘ring (/pay).',
  'bot.codeUsage': 'Kodni shunday yuboring: /code ABCD2345', 'bot.codeOk': 'Kod qabul qilindi ✅ Endi ilovani ochishingiz mumkin.',
  'bot.status': 'Til: {lang}\nMavzu: {theme}\nRuxsat: {access}',
  'status.yes': 'bor ✅', 'status.no': 'yo‘q', 'status.free': 'to‘lov talab qilinmaydi', 'status.pending': 'chekingiz tekshirilmoqda ⏳',
  'bot.langPick': 'Tilni tanlang:', 'bot.langSet': 'Til o‘zgartirildi ✅',
  'bot.themePick': 'Mavzuni tanlang:', 'bot.themeSet': 'Mavzu o‘zgartirildi ✅ Ilovani qayta ochganda ko‘rinadi.',
  'bot.unknown': 'Tushunmadim. /help ni bosing.',
  'cmd.start': 'Ilovani ochish', 'cmd.pay': 'To‘lov ma’lumotlari', 'cmd.code': 'Kirish kodini kiritish',
  'cmd.status': 'Holatim', 'cmd.lang': 'Tilni tanlash', 'cmd.theme': 'Mavzuni tanlash', 'cmd.share': 'Do‘stlarga ulashish', 'cmd.help': 'Yordam',
  'bot.friendProgress': 'Taklif: {n}/{goal}', 'bot.rewardUnlocked': '🎉 {goal} ta do‘st taklif qildingiz. Ilova siz uchun bepul ochildi!', 'bot.refPromo': '🎁 Yoki {goal} ta do‘st taklif qiling: ilova bepul ochiladi. Havola: /share', 'inv.promo': 'Yoki {goal} ta do‘stingizni taklif qiling: ilova bepul ochiladi.', 'inv.progress': '{n}/{goal} do‘st', 'bot.helpContact': '\n\n💬 Talab va takliflar: {admin}', 'bot.writeAdmin': 'Adminga yozish', 'bot.shareBtn': 'Do‘stlarga yuborish', 'bot.invited': 'Siz taklif qilgan do‘stlar: {n}', 'bot.friendJoined': '{name} sizning havolangiz orqali qo‘shildi 🎉',
  'bot.inviteText': 'Tejash: o‘zgaruvchan daromadda tejash yordamchisi',
  'inv.title': 'Do‘stlarni taklif qilish', 'inv.hint': 'Shaxsiy havolangiz. Do‘stingiz shu havola orqali kirsa, sizga xabar keladi.', 'inv.share': 'Ulashish', 'inv.copy': 'Nusxa olish', 'inv.copied': 'Nusxa olindi', 'inv.count': 'Taklif qilinganlar: {n}',

  'admin.receipt': '🧾 Yangi chek #{id}\nFoydalanuvchi: {name}\nID: {uid}\nSumma: {price}',
  'admin.ok': 'Kod berish (Tasdiqlash)', 'admin.no': 'Rad etish',
  'admin.approved': '✅ #{id} tasdiqlandi, kod: {code}', 'admin.rejected': '❌ #{id} rad etildi',
  'admin.already': 'Bu chek allaqachon ko‘rib chiqilgan.', 'admin.denied': 'Ruxsat yo‘q.',
  'admin.stats': '📊 Statistika\nFoydalanuvchilar: {users}\nRuxsati borlar: {access}\nTo‘lov kutilmoqda: {pending}\nTasdiqlangan to‘lovlar: {paid}\nTaklif orqali kirganlar: {refs}\nMa’lumot saqlaganlar: {data}\nBugungi so‘rovlar (taxminan): {req} / 100 000', 'admin.revoked': 'Bekor qilindi: {n} ta.', 'admin.granted': 'Ruxsat berildi: {id}', 'admin.bound': 'Siz admin sifatida ulandingiz. Cheklar shu yerga keladi.', 'admin.usage': 'Format: {cmd}',
} as const;
export type Key = keyof typeof uz;

const ru: Record<Key, string> = {
  'store.title': 'Магазин Tejamkor', 'store.search': 'Поиск модулей', 'store.cat.all': 'Все', 'store.cat.save': 'Накопления', 'store.cat.plan': 'Планирование', 'store.cat.report': 'Отчёты', 'store.mine': 'Мои модули', 'store.all': 'Все модули', 'store.none': 'Ничего не найдено', 'store.open': 'Открыть', 'store.activate': 'Включить', 'store.locked': 'Заблокирован', 'store.unlock': 'Открыть по коду', 'store.enter': 'Войти', 'store.active': 'Активен', 'store.inactive': 'Не включён', 'store.version': 'Версия', 'store.status': 'Статус', 'store.about': 'Описание', 'store.features': 'Возможности', 'store.preview': 'Как выглядит', 'store.sample': 'Пример данных', 'store.lockedBanner': 'Чтобы открыть модули, нужен доступ. Все модули открываются одной оплатой.', 'store.badge.core': 'Основной', 'store.badge.new': 'Новое', 'store.badge.rec': 'Рекомендуем', 'store.back': 'Назад', 'store.settings': 'Настройки', 'store.coreOn': 'Основной модуль, всегда включён', 'store.lockedNote': 'Модуль заблокирован. Оплатите или введите код доступа.', 'res.thisMonth': 'Отложено в этом месяце: {v}', 'res.how': 'С каждого дохода заданный процент автоматически уходит в накопления. С суммы сверх базового месяца откладывается дополнительная доля.', 'res.presets': 'Быстрый выбор', 'rep.hint': 'Файл придёт в ваш чат Telegram.', 'cal.title': 'Календарь месяца', 'cmd.apps': 'Каталог модулей', 'bot.apps': 'Каталог модулей. Откройте нужный модуль сразу:', 'bot.appsUnknown': 'Такого модуля нет. Список: /apps',
  'tab.home': 'Главная', 'tab.history': 'Записи', 'tab.goals': 'Цели', 'tab.stats': 'Анализ', 'tab.settings': 'Настройки',
  'notice.demo': 'Демо-режим: данные хранятся только на этом устройстве.',
  'notice.offline': 'Нет связи. Изменения сохранены на устройстве и отправятся позже.',
  'notice.auth': 'Сессия устарела. Закройте и откройте приложение заново.',
  'notice.locked': 'Доступ закрыт. Откройте приложение заново.',
  'loading': 'Загрузка…',
  'unit.sum': 'сум', 'close': 'Закрыть', 'save': 'Сохранить', 'delete': 'Удалить',

  'dash.balance': 'чистый остаток', 'dash.wallet': 'Всего в кошельке: {v}',
  'dash.income': 'Доход', 'dash.expense': 'Расход', 'dash.saving': 'Накопления', 'dash.rate': 'Норма сбережений:',
  'btn.income': '+ Доход', 'btn.expense': '− Расход', 'btn.toSaving': 'Отложить в накопления',
  'dash.baseTitle': 'Сравнение с базовым месяцем',
  'dash.baseEmpty': 'Норма появится после первого полного месяца. Сейчас её можно задать вручную в настройках.',
  'dash.norm': 'норма {v}',
  'msg.good': 'Хороший месяц! Если часть излишка пойдёт в запас, слабые месяцы пройдут легче.',
  'msg.mid': 'Месяц ещё идёт. Неровные поступления — это нормально.',
  'msg.low': 'Этот месяц слабее. Это нормально: подушка существует именно для таких периодов.',
  'dash.leftoverOf': 'Остаток за {m}', 'dash.leftoverFree': 'Свободно {v}.', 'dash.sweep': 'Перевести в накопления',
  'dash.notes': 'Напоминания',

  'hist.list': 'Записи', 'hist.recurring': 'Регулярные', 'hist.search': 'Поиск по категории, тегу или заметке',
  'hist.none': 'Записей пока нет.', 'hist.more': 'Показать ещё',
  'hist.confirmDelete': 'Удалить запись? Связанное автонакопление тоже удалится.',
  'hist.thisMonth': 'Этот месяц', 'hist.recEmpty': 'Добавьте аренду, связь или ожидаемое поступление.',
  'rec.income': 'Поступление', 'rec.bill': 'Платёж', 'rec.day': '{d}-е число', 'rec.done': '✓ Выполнено',
  'rec.came': 'Пришло', 'rec.paid': 'Оплачено', 'rec.confirmRemove': 'Удалить «{t}» из списка?',
  'hist.add': '+ Добавить', 'hist.recHint': 'После нажатия «Пришло» правила накопления применяются автоматически.',

  'goal.cushion': 'Финансовая подушка', 'goal.cushionSize': 'Размер подушки (введите, чтобы изменить)',
  'goal.withdrawFirst': 'Сначала снимите деньги с накоплений.', 'goal.confirmDelete': 'Удалить «{n}»?',
  'goal.new': '+ Новая цель', 'goal.transfer': 'Перевести или снять',

  'an.six': 'Динамика за 6 месяцев', 'an.cats': 'Категории расходов', 'an.noExpense': 'В этом месяце расходов нет.',

  'sh.amount': 'Сумма', 'sh.newIncome': 'Новый доход', 'sh.newExpense': 'Новый расход',
  'sh.tags': 'Теги (например: клиент, дом)', 'sh.note': 'Заметка', 'sh.date': 'Дата',
  'sh.autoSave': 'Отложить {v} в накопления', 'sh.bonus': 'Бонус хорошего месяца: {v}',
  'sh.saving': 'Накопления', 'sh.out': 'Снять', 'sh.goal': 'Цель', 'sh.tooMuch': 'В этой цели только {v}.',
  'sh.recTitle': 'Регулярный платёж или поступление', 'sh.recName': 'Название (например: Аренда)', 'sh.category': 'Категория',
  'sh.day': 'Какого числа каждого месяца (1–31)', 'sh.goalTitle': 'Новая цель', 'sh.goalName': 'Название (например: Ноутбук)',

  'set.language': 'Язык', 'set.theme': 'Тема',
  'theme.auto': 'Telegram (авто)', 'theme.light': 'Светлая', 'theme.dark': 'Тёмная',
  'theme.emerald': 'Зелёные финансы', 'theme.gold': 'Ночное золото',
  'set.currency': 'Валюта', 'set.rate': 'Сколько сумов в 1 USD (для новых записей)', 'set.rubRate': 'Сколько сумов в 1 рубле (для новых записей)', 'set.autoRate': 'Курс Центрального банка (авто)', 'set.autoInfo': '1 USD = {usd} сум · 1 ₽ = {rub} сум · {date}', 'set.rules': 'Правила накопления',
  'set.percent': 'С каждого дохода, %', 'set.bonus': 'С превышения базы (хороший месяц), %',
  'set.baseQ': 'Как считать базовый месяц?', 'set.avg': 'Среднее', 'set.min': 'Минимум', 'set.manual': 'Вручную',
  'set.norm': 'Норма ({c})', 'set.remind': 'Напоминания (через бота, 19:00)',
  'set.rIncome': 'Записать доход', 'set.rBills': 'Обязательные платежи', 'set.rMonth': 'Итоги месяца',
  'set.data': 'Данные', 'set.csv': 'Экспорт CSV', 'set.json': 'Экспорт JSON', 'set.restore': 'Восстановить из JSON',
  'set.demo': 'Загрузить пример данных', 'set.wipe': 'Удалить всё',
  'set.sent': 'Файл отправлен в чат с ботом.', 'set.notSent': 'Не отправлено. Нажмите /start в боте и попробуйте снова.',
  'set.restored': 'Восстановлено.', 'set.badFile': 'Файл не подходит.',
  'set.confirmRestore': 'Заменить текущие данные данными из файла?',
  'set.confirmWipe': 'Удалить все данные? Это нельзя отменить.',

  'rem.overdue': 'срок прошёл', 'rem.today': 'сегодня', 'rem.inDays': 'через {n} дн.',
  'rem.bill': '{title}: {v}, {when}.',
  'rem.noIncome': 'Уже неделю нет записей о доходе. Если были поступления, добавьте их.',
  'rem.monthLeft': 'Итоги месяца: свободный остаток {v}. Отложим часть?',
  'rem.monthReview': 'Итоги месяца: посмотрите сводку.', 'rem.hello': 'Здравствуйте!',

  'gate.title': 'Оплата доступа', 'gate.intro': 'Для использования приложения внесите разовый платёж.',
  'gate.price': 'Стоимость', 'gate.card': 'Номер карты', 'gate.holder': 'Владелец карты',
  'gate.step1': '1. Переведите {price} на карту.', 'gate.step2': '2. Отправьте боту чек (скриншот).',
  'gate.step3': '3. После подтверждения админом бот пришлёт код доступа.',
  'gate.openBot': 'Открыть бота', 'gate.copy': 'Копировать', 'gate.copied': 'Скопировано ✓',
  'gate.codePh': 'Код доступа', 'gate.enter': 'Ввести код',
  'gate.err.invalid': 'Неверный код.', 'gate.err.expired': 'Срок действия кода истёк.', 'gate.err.used': 'Код уже использован.',
  'gate.err.revoked': 'Код отозван.', 'gate.err.locked': 'Слишком много попыток. Попробуйте позже.',
  'gate.err.net': 'Ошибка связи. Попробуйте снова.',

  'bot.open': 'Открыть приложение',
  'bot.welcome': 'Здравствуйте! Добро пожаловать в Tejash.\nОткройте приложение кнопкой ниже.',
  'bot.welcomeLocked': 'Здравствуйте! Чтобы пользоваться Tejash, сначала оплатите через /pay, затем введите код доступа командой /code.',
  'bot.help': 'Tejash: учёт сбережений при нерегулярном доходе.\n\n/start: открыть приложение\n/apps: каталог модулей\n/pay: реквизиты для оплаты\n/code КОД: ввести код доступа\n/status: мой статус\n/lang: выбрать язык\n/theme: выбрать тему\n/share: поделиться с друзьями\n/about: о приложении\n/help: помощь',
  'bot.intro': 'Tejash: помощник по сбережениям для нерегулярного дохода.\n\n💡 Сравнивает каждый месяц с вашим базовым\n💰 Сам откладывает 10–20% с каждого поступления\n🛡 Пополняет финансовую подушку\n🌐 4 языка и 4 темы',
  'bot.about': 'Tejash: помощник по сбережениям для нерегулярного дохода.\n\nПроблема: то густо, то пусто, поэтому откладывать каждый месяц трудно.\n\nРешение:\n💡 сравнивает каждый месяц с вашим базовым\n💰 автоматически откладывает 10–20% с поступления\n🛡 пополняет финансовую подушку\n🌐 4 языка (узбекский латиницей и кириллицей, русский, английский) и 4 темы\n\nДоступ: оплатите на карту через /pay, отправьте чек боту, админ подтвердит и выдаст код, введите его командой /code.\n\nСписок команд: /help',
  'cmd.about': 'О приложении',
  'admin.wipeAsk': 'Все пользователи ({n}) будут удалены полностью: профиль, оплаты, коды и данные в приложении. Останетесь только вы (админ). Отменить нельзя. Продолжить?', 'admin.wipeYes': 'Да, удалить всех', 'admin.wipeNo': 'Отмена', 'admin.wipeDone': 'Удалено пользователей: {n}. Остался только админ.', 'admin.wipeCancel': 'Отменено. Ничего не удалено.',
  'bot.helpAdmin': '\n\nАдмин:\n/revoke КОД или ID: отозвать доступ\n/grant ID: выдать доступ\n/stats: статистика\n/reset: удалить всех пользователей',
  'bot.share': 'Отправьте друзьям эту ссылку:\n{link}\n\nДанные каждого хранятся отдельно и видны только ему.',
  'bot.shareNoLink': 'Узнайте ссылку на бота через @BotFather и отправьте друзьям.',
  'bot.pay': 'Для оплаты:\n\nКарта: {card}\nВладелец: {holder}\nСумма: {price}\n\nПосле перевода отправьте сюда чек (фото или файл).',
  'bot.payFree': 'Сейчас оплата не требуется.', 'bot.hasAccess': 'У вас уже есть доступ ✅',
  'bot.receiptSent': 'Чек получен. Код придёт после проверки админом.',
  'bot.receiptPending': 'Ваш чек уже на проверке. Пожалуйста, подождите.',
  'bot.receiptType': 'Отправьте чек в виде фото или PDF-файла.',
  'bot.receiptFail': 'Сейчас не удалось передать чек админу. Отправьте его ещё раз чуть позже.',
  'bot.approved': 'Оплата подтверждена ✅\n\nВаш код доступа: {code}\n\nОтправьте здесь /code {code} или введите его в приложении. Код принадлежит только вам и действует {days} дн.',
  'bot.rejected': 'Чек не подтверждён ❌. Отправьте правильный чек и попробуйте снова (/pay).',
  'bot.codeUsage': 'Отправьте код так: /code ABCD2345', 'bot.codeOk': 'Код принят ✅ Теперь можно открыть приложение.',
  'bot.status': 'Язык: {lang}\nТема: {theme}\nДоступ: {access}',
  'status.yes': 'есть ✅', 'status.no': 'нет', 'status.free': 'оплата не требуется', 'status.pending': 'чек на проверке ⏳',
  'bot.langPick': 'Выберите язык:', 'bot.langSet': 'Язык изменён ✅',
  'bot.themePick': 'Выберите тему:', 'bot.themeSet': 'Тема изменена ✅ Она применится при следующем открытии приложения.',
  'bot.unknown': 'Не понял. Нажмите /help.',
  'cmd.start': 'Открыть приложение', 'cmd.pay': 'Реквизиты для оплаты', 'cmd.code': 'Ввести код доступа',
  'cmd.status': 'Мой статус', 'cmd.lang': 'Выбрать язык', 'cmd.theme': 'Выбрать тему', 'cmd.share': 'Поделиться с друзьями', 'cmd.help': 'Помощь',
  'bot.friendProgress': 'Приглашено: {n}/{goal}', 'bot.rewardUnlocked': '🎉 Вы пригласили {goal} друзей. Приложение открыто для вас бесплатно!', 'bot.refPromo': '🎁 Или пригласите {goal} друзей: приложение откроется бесплатно. Ссылка: /share', 'inv.promo': 'Или пригласите {goal} друзей: приложение откроется бесплатно.', 'inv.progress': '{n}/{goal} друзей', 'bot.helpContact': '\n\n💬 Пожелания и предложения: {admin}', 'bot.writeAdmin': 'Написать админу', 'bot.shareBtn': 'Отправить друзьям', 'bot.invited': 'Приглашено друзей: {n}', 'bot.friendJoined': '{name} присоединился(ась) по вашей ссылке 🎉',
  'bot.inviteText': 'Tejash: помощник по накоплениям при нерегулярном доходе',
  'inv.title': 'Пригласить друзей', 'inv.hint': 'Ваша личная ссылка. Когда друг зайдёт по ней, вы получите уведомление.', 'inv.share': 'Поделиться', 'inv.copy': 'Копировать', 'inv.copied': 'Скопировано', 'inv.count': 'Приглашено: {n}',

  'admin.receipt': '🧾 Новый чек #{id}\nПользователь: {name}\nID: {uid}\nСумма: {price}',
  'admin.ok': 'Выдать код (Подтвердить)', 'admin.no': 'Отклонить',
  'admin.approved': '✅ #{id} подтверждён, код: {code}', 'admin.rejected': '❌ #{id} отклонён',
  'admin.already': 'Этот чек уже обработан.', 'admin.denied': 'Нет доступа.',
  'admin.stats': '📊 Статистика\nПользователей: {users}\nС доступом: {access}\nОжидают оплаты: {pending}\nПодтверждённых оплат: {paid}\nПришли по приглашению: {refs}\nС сохранёнными данными: {data}\nЗапросов сегодня (примерно): {req} / 100 000', 'admin.revoked': 'Отозвано: {n}.', 'admin.granted': 'Доступ выдан: {id}', 'admin.bound': 'Вы подключены как админ. Чеки будут приходить сюда.', 'admin.usage': 'Формат: {cmd}',
};

const en: Record<Key, string> = {
  'store.title': 'Tejamkor Store', 'store.search': 'Search modules', 'store.cat.all': 'All', 'store.cat.save': 'Saving', 'store.cat.plan': 'Planning', 'store.cat.report': 'Reports', 'store.mine': 'My modules', 'store.all': 'All modules', 'store.none': 'Nothing found', 'store.open': 'Open', 'store.activate': 'Activate', 'store.locked': 'Locked', 'store.unlock': 'Unlock with code', 'store.enter': 'Enter', 'store.active': 'Active', 'store.inactive': 'Not activated', 'store.version': 'Version', 'store.status': 'Status', 'store.about': 'About', 'store.features': 'Features', 'store.preview': 'Preview', 'store.sample': 'Sample data', 'store.lockedBanner': 'You need access to open modules. One payment unlocks all of them.', 'store.badge.core': 'Core', 'store.badge.new': 'New', 'store.badge.rec': 'Recommended', 'store.back': 'Back', 'store.settings': 'Settings', 'store.coreOn': 'Core module, always on', 'store.lockedNote': 'This module is locked. Pay or enter your access code.', 'res.thisMonth': 'Saved this month: {v}', 'res.how': 'A set percentage of every income moves to savings automatically. Income above your base month adds an extra share.', 'res.presets': 'Quick pick', 'rep.hint': 'The file is sent to your Telegram chat.', 'cal.title': 'Month calendar', 'cmd.apps': 'Module catalog', 'bot.apps': 'Module catalog. Open a module directly:', 'bot.appsUnknown': 'No such module. List: /apps',
  'tab.home': 'Home', 'tab.history': 'Entries', 'tab.goals': 'Goals', 'tab.stats': 'Insights', 'tab.settings': 'Settings',
  'notice.demo': 'Demo mode: data stays on this device only.',
  'notice.offline': 'No connection. Changes are kept on the device and will sync later.',
  'notice.auth': 'Session expired. Close and reopen the app.',
  'notice.locked': 'Access is closed. Please reopen the app.',
  'loading': 'Loading…',
  'unit.sum': 'UZS', 'close': 'Close', 'save': 'Save', 'delete': 'Delete',

  'dash.balance': 'net balance', 'dash.wallet': 'Total in wallet: {v}',
  'dash.income': 'Income', 'dash.expense': 'Expenses', 'dash.saving': 'Savings', 'dash.rate': 'Savings rate:',
  'btn.income': '+ Income', 'btn.expense': '− Expense', 'btn.toSaving': 'Move to savings',
  'dash.baseTitle': 'Compared with baseline month',
  'dash.baseEmpty': 'The baseline appears after the first full month. You can also set it manually in settings.',
  'dash.norm': 'baseline {v}',
  'msg.good': 'A good month! Setting aside part of the surplus makes slow months easier.',
  'msg.mid': 'The month is still going. Uneven income is normal.',
  'msg.low': 'A slower month. That is normal: the cushion exists for exactly these times.',
  'dash.leftoverOf': '{m} leftover', 'dash.leftoverFree': '{v} is free.', 'dash.sweep': 'Move to savings',
  'dash.notes': 'Reminders',

  'hist.list': 'Entries', 'hist.recurring': 'Recurring', 'hist.search': 'Search by category, tag or note',
  'hist.none': 'No entries yet.', 'hist.more': 'Show more',
  'hist.confirmDelete': 'Delete this entry? Its auto-saving entry will be deleted too.',
  'hist.thisMonth': 'This month', 'hist.recEmpty': 'Add rent, phone bills or expected income.',
  'rec.income': 'Income', 'rec.bill': 'Bill', 'rec.day': 'day {d}', 'rec.done': '✓ Done',
  'rec.came': 'Received', 'rec.paid': 'Paid', 'rec.confirmRemove': 'Remove “{t}” from the list?',
  'hist.add': '+ Add', 'hist.recHint': 'Tapping “Received” applies your saving rules automatically.',

  'goal.cushion': 'Financial cushion', 'goal.cushionSize': 'Cushion size (type to change)',
  'goal.withdrawFirst': 'Withdraw the money from savings first.', 'goal.confirmDelete': 'Delete “{n}”?',
  'goal.new': '+ New goal', 'goal.transfer': 'Deposit or withdraw',

  'an.six': '6-month trend', 'an.cats': 'Expense categories', 'an.noExpense': 'No expenses this month.',

  'sh.amount': 'Amount', 'sh.newIncome': 'New income', 'sh.newExpense': 'New expense',
  'sh.tags': 'Tags (e.g. client, home)', 'sh.note': 'Note', 'sh.date': 'Date',
  'sh.autoSave': 'Move {v} to savings', 'sh.bonus': 'Good-month bonus: {v}',
  'sh.saving': 'Savings', 'sh.out': 'Withdraw', 'sh.goal': 'Goal', 'sh.tooMuch': 'This goal only has {v}.',
  'sh.recTitle': 'Recurring bill or income', 'sh.recName': 'Name (e.g. Rent)', 'sh.category': 'Category',
  'sh.day': 'Day of each month (1–31)', 'sh.goalTitle': 'New goal', 'sh.goalName': 'Name (e.g. Laptop)',

  'set.language': 'Language', 'set.theme': 'Theme',
  'theme.auto': 'Telegram (auto)', 'theme.light': 'Light', 'theme.dark': 'Dark',
  'theme.emerald': 'Emerald Finance', 'theme.gold': 'Midnight Gold',
  'set.currency': 'Currency', 'set.rate': 'UZS per 1 USD (for new entries)', 'set.rubRate': 'UZS per 1 RUB (for new entries)', 'set.autoRate': 'Central bank rate (auto)', 'set.autoInfo': '1 USD = {usd} UZS · 1 ₽ = {rub} UZS · {date}', 'set.rules': 'Saving rules',
  'set.percent': 'From every income, %', 'set.bonus': 'From the amount above baseline (good month), %',
  'set.baseQ': 'How should the baseline month be calculated?', 'set.avg': 'Average', 'set.min': 'Minimum', 'set.manual': 'Manual',
  'set.norm': 'Baseline ({c})', 'set.remind': 'Reminders (via bot, 19:00)',
  'set.rIncome': 'Log income', 'set.rBills': 'Required bills', 'set.rMonth': 'Month end',
  'set.data': 'Data', 'set.csv': 'Export CSV', 'set.json': 'Export JSON', 'set.restore': 'Restore from JSON backup',
  'set.demo': 'Load sample data', 'set.wipe': 'Delete everything',
  'set.sent': 'The file was sent to your bot chat.', 'set.notSent': 'Not sent. Press /start in the bot and try again.',
  'set.restored': 'Restored.', 'set.badFile': 'The file does not match.',
  'set.confirmRestore': 'Replace current data with the file contents?',
  'set.confirmWipe': 'Delete all data? This cannot be undone.',

  'rem.overdue': 'overdue', 'rem.today': 'today', 'rem.inDays': 'in {n} days',
  'rem.bill': '{title}: {v}, {when}.',
  'rem.noIncome': 'No income logged for a week. If you received any, please add it.',
  'rem.monthLeft': 'Month end: {v} is free. Set part of it aside?',
  'rem.monthReview': 'Month end: take a look at your summary.', 'rem.hello': 'Hello!',

  'gate.title': 'Payment for access', 'gate.intro': 'Make a one-time payment to use the app.',
  'gate.price': 'Price', 'gate.card': 'Card number', 'gate.holder': 'Card holder',
  'gate.step1': '1. Transfer {price} to the card.', 'gate.step2': '2. Send the receipt (screenshot) to the bot.',
  'gate.step3': '3. After the admin confirms, the bot sends you an access code.',
  'gate.openBot': 'Open bot', 'gate.copy': 'Copy', 'gate.copied': 'Copied ✓',
  'gate.codePh': 'Access code', 'gate.enter': 'Enter code',
  'gate.err.invalid': 'Invalid code.', 'gate.err.expired': 'This code has expired.', 'gate.err.used': 'This code was already used.',
  'gate.err.revoked': 'This code was revoked.', 'gate.err.locked': 'Too many attempts. Try again later.',
  'gate.err.net': 'Connection error. Please try again.',

  'bot.open': 'Open app',
  'bot.welcome': 'Hello! Welcome to Tejash.\nOpen the app with the button below.',
  'bot.welcomeLocked': 'Hello! To use Tejash, first pay via /pay, then enter your access code with /code.',
  'bot.help': 'Tejash: saving tracker for irregular income.\n\n/start: open the app\n/apps: module catalog\n/pay: payment details\n/code CODE: enter access code\n/status: my status\n/lang: choose language\n/theme: choose theme\n/share: share with friends\n/about: about the app\n/help: help',
  'bot.intro': 'Tejash: a saving assistant for irregular income.\n\n💡 Compares each month with your base month\n💰 Sets aside 10–20% of every income automatically\n🛡 Builds your financial cushion\n🌐 4 languages and 4 themes',
  'bot.about': 'Tejash: a saving assistant for irregular income.\n\nProblem: some months you earn a lot, some a little, so saving every month is hard.\n\nSolution:\n💡 compares each month with your base month\n💰 automatically sets aside 10–20% of every income\n🛡 builds your financial cushion\n🌐 4 languages (Uzbek Latin and Cyrillic, Russian, English) and 4 themes\n\nAccess: pay by card via /pay, send the receipt to the bot, the admin confirms and gives a code, enter it with /code.\n\nAll commands: /help',
  'cmd.about': 'About the app',
  'admin.wipeAsk': 'All users ({n}) will be deleted completely: profile, payments, codes and app data. Only you (admin) stay. This cannot be undone. Continue?', 'admin.wipeYes': 'Yes, delete everyone', 'admin.wipeNo': 'Cancel', 'admin.wipeDone': 'Deleted {n} users. Only the admin is left.', 'admin.wipeCancel': 'Cancelled. Nothing was deleted.',
  'bot.helpAdmin': '\n\nAdmin:\n/revoke CODE or ID: revoke access\n/grant ID: grant access\n/stats: statistics\n/reset: delete all users',
  'bot.share': 'Send this link to your friends:\n{link}\n\nEveryone’s data is separate and visible only to them.',
  'bot.shareNoLink': 'Find the bot’s link via @BotFather and send it to your friends.',
  'bot.pay': 'To pay:\n\nCard: {card}\nHolder: {holder}\nAmount: {price}\n\nAfter the transfer, send the receipt (photo or file) here.',
  'bot.payFree': 'No payment is required right now.', 'bot.hasAccess': 'You already have access ✅',
  'bot.receiptSent': 'Receipt received. You will get a code once the admin checks it.',
  'bot.receiptPending': 'Your receipt is already being checked. Please wait.',
  'bot.receiptType': 'Please send the receipt as a photo or a PDF file.',
  'bot.receiptFail': 'Could not deliver the receipt to the admin right now. Please send it again shortly.',
  'bot.approved': 'Payment confirmed ✅\n\nYour access code: {code}\n\nSend /code {code} here or enter it in the app. The code belongs only to you and is valid for {days} days.',
  'bot.rejected': 'The receipt was not accepted ❌. Send a correct receipt and try again (/pay).',
  'bot.codeUsage': 'Send the code like this: /code ABCD2345', 'bot.codeOk': 'Code accepted ✅ You can open the app now.',
  'bot.status': 'Language: {lang}\nTheme: {theme}\nAccess: {access}',
  'status.yes': 'yes ✅', 'status.no': 'no', 'status.free': 'no payment required', 'status.pending': 'receipt under review ⏳',
  'bot.langPick': 'Choose a language:', 'bot.langSet': 'Language changed ✅',
  'bot.themePick': 'Choose a theme:', 'bot.themeSet': 'Theme changed ✅ It applies the next time you open the app.',
  'bot.unknown': 'I did not understand. Press /help.',
  'cmd.start': 'Open the app', 'cmd.pay': 'Payment details', 'cmd.code': 'Enter access code',
  'cmd.status': 'My status', 'cmd.lang': 'Choose language', 'cmd.theme': 'Choose theme', 'cmd.share': 'Share with friends', 'cmd.help': 'Help',
  'bot.friendProgress': 'Invited: {n}/{goal}', 'bot.rewardUnlocked': '🎉 You invited {goal} friends. The app is now unlocked for free!', 'bot.refPromo': '🎁 Or invite {goal} friends: the app unlocks for free. Link: /share', 'inv.promo': 'Or invite {goal} friends: the app unlocks for free.', 'inv.progress': '{n}/{goal} friends', 'bot.helpContact': '\n\n💬 Feedback and suggestions: {admin}', 'bot.writeAdmin': 'Message the admin', 'bot.shareBtn': 'Send to friends', 'bot.invited': 'Friends you invited: {n}', 'bot.friendJoined': '{name} joined via your link 🎉',
  'bot.inviteText': 'Tejash: a savings helper for irregular income',
  'inv.title': 'Invite friends', 'inv.hint': 'Your personal link. You will be notified when a friend joins through it.', 'inv.share': 'Share', 'inv.copy': 'Copy', 'inv.copied': 'Copied', 'inv.count': 'Invited: {n}',

  'admin.receipt': '🧾 New receipt #{id}\nUser: {name}\nID: {uid}\nAmount: {price}',
  'admin.ok': 'Give code (Approve)', 'admin.no': 'Reject',
  'admin.approved': '✅ #{id} approved, code: {code}', 'admin.rejected': '❌ #{id} rejected',
  'admin.already': 'This receipt was already handled.', 'admin.denied': 'No permission.',
  'admin.stats': '📊 Stats\nUsers: {users}\nWith access: {access}\nPayments pending: {pending}\nApproved payments: {paid}\nJoined via invites: {refs}\nUsers with saved data: {data}\nRequests today (approx.): {req} / 100,000', 'admin.revoked': 'Revoked: {n}.', 'admin.granted': 'Access granted: {id}', 'admin.bound': 'You are connected as admin. Receipts will arrive here.', 'admin.usage': 'Format: {cmd}',
};

const cyrCache = new Map<Key, string>();
export function t(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let text: string;
  if (lang === 'ru') text = ru[key];
  else if (lang === 'en') text = en[key];
  else if (lang === 'uz-cyrl') {
    let c = cyrCache.get(key);
    if (c === undefined) { c = toCyrillic(uz[key]); cyrCache.set(key, c); }
    text = c;
  } else text = uz[key];
  text ??= key;
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
}
export const unitSum = (lang: Lang) => t(lang, 'unit.sum');

// ---------- Oylar, kategoriyalar ----------
const MONTHS: Record<'uz' | 'ru' | 'en', string[]> = {
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export function monthLabel(month: string, lang: Lang) {
  const i = Number(month.slice(5)) - 1;
  const name = lang === 'ru' ? MONTHS.ru[i] : lang === 'en' ? MONTHS.en[i] : lang === 'uz-cyrl' ? toCyrillic(MONTHS.uz[i]) : MONTHS.uz[i];
  return `${name} ${month.slice(0, 4)}`;
}

/** Ma’lumotda kategoriya doim o‘zbekcha (lotin) saqlanadi; faqat ko‘rsatishda tarjima qilinadi. */
const CATS: Record<string, { ru: string; en: string }> = {
  'Oziq-ovqat': { ru: 'Продукты', en: 'Food' }, 'Transport': { ru: 'Транспорт', en: 'Transport' },
  'Ijara': { ru: 'Аренда', en: 'Rent' }, 'Kommunal': { ru: 'Коммунальные', en: 'Utilities' },
  'Aloqa': { ru: 'Связь', en: 'Phone & internet' }, 'Sog‘liq': { ru: 'Здоровье', en: 'Health' },
  'Ta’lim': { ru: 'Образование', en: 'Education' }, 'Kiyim': { ru: 'Одежда', en: 'Clothing' },
  'Dam olish': { ru: 'Отдых', en: 'Leisure' }, 'Qarz': { ru: 'Долг', en: 'Debt' }, 'Boshqa': { ru: 'Другое', en: 'Other' },
  'Maosh': { ru: 'Зарплата', en: 'Salary' }, 'Loyiha': { ru: 'Проект', en: 'Project' }, 'Bonus': { ru: 'Бонус', en: 'Bonus' },
  'Savdo': { ru: 'Торговля', en: 'Sales' }, 'Sovg‘a': { ru: 'Подарок', en: 'Gift' },
  'Avto-tejash': { ru: 'Автонакопление', en: 'Auto-saving' }, 'Oy qoldig‘i': { ru: 'Остаток месяца', en: 'Month leftover' },
  'Qo‘lda': { ru: 'Вручную', en: 'Manual' }, 'Jamg‘armadan': { ru: 'Из накоплений', en: 'From savings' },
};
export function catLabel(lang: Lang, name: string) {
  const c = CATS[name];
  if (!c) return name;
  return lang === 'ru' ? c.ru : lang === 'en' ? c.en : lang === 'uz-cyrl' ? toCyrillic(name) : name;
}
export const catKnown = (name: string) => name in CATS;
/** Standart "Moliyaviy yostiqcha" maqsadi nomini tilga moslaydi, foydalanuvchi yozgan nomlarga tegmaydi. */
export const goalName = (lang: Lang, g: { name: string; emergency: boolean }) =>
  g.emergency && g.name === 'Moliyaviy yostiqcha' ? t(lang, 'goal.cushion') : g.name;
