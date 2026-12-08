export const languages = ["az", "en", "ru"] as const;
export type Lang = (typeof languages)[number];

const rows = [
  ["nav_home", "Ana səhifə", "Home", "Главная"],
  ["nav_menu", "Menyu", "Menu", "Меню"],
  ["nav_reserve", "Rezervasiya", "Reserve", "Бронь"],
  ["nav_card", "Ştamp kartı", "Stamp Card", "Карта штампов"],
  ["nav_contact", "Əlaqə", "Contact", "Контакты"],
  ["skip", "Məzmuna keç", "Skip to content", "К содержанию"],
  ["search", "Menyuda axtar", "Search the menu", "Поиск по меню"],
  ["photos", "Şəkillər", "Photos", "Фото"],
  ["list", "Siyahı", "List", "Список"],
  ["sold_out", "Bitib", "Unavailable", "Нет"],
  ["add", "Səbətə əlavə et", "Add to cart", "В корзину"],
  ["close", "Bağla", "Close", "Закрыть"],
  ["cart", "Səbət", "Cart", "Корзина"],
  ["empty_cart", "Səbət boşdur.", "The cart is empty.", "Корзина пуста."],
  ["clear", "Səbəti təmizlə", "Clear cart", "Очистить"],
  ["notes", "Qeyd", "Note", "Заметка"],
  ["name", "Ad", "Name", "Имя"],
  ["phone", "Telefon", "Phone", "Телефон"],
  ["email", "E-poçt", "Email", "Эл. почта"],
  ["password", "Şifrə", "Password", "Пароль"],
  ["table", "Masa nömrəsi", "Table number", "Номер стола"],
  ["guests", "Qonaq sayı", "Guests", "Гости"],
  ["date", "Tarix", "Date", "Дата"],
  ["time", "Saat", "Time", "Время"],
  ["submit_order", "Sifarişi göndər", "Send order", "Отправить заказ"],
  ["submit_reserve", "Rezervasiyanı göndər", "Request reservation", "Отправить бронь"],
  ["total", "Yekun", "Total", "Итого"],
  ["subtotal", "Cəm", "Subtotal", "Сумма"],
  ["remove", "Sil", "Remove", "Удалить"],
  ["qty", "Say", "Quantity", "Количество"],
  ["reserve_title", "Masa rezervasiyası", "Reserve a table", "Бронь стола"],
  ["reserve_ok", "Rezervasiya qəbul olundu. Status: gözləmədə.", "The reservation was received. Status: pending.", "Бронь принята. Статус: ожидание."],
  ["cancel_reserve", "Rezervasiyanı ləğv et", "Cancel a reservation", "Отменить бронь"],
  ["cancel_code", "Rezervasiya kodu", "Reservation code", "Код брони"],
  ["card_title", "Ştamp kartı", "Stamp Card", "Карта штампов"],
  ["login", "Daxil ol", "Sign in", "Войти"],
  ["register", "Kart aç", "Create card", "Открыть карту"],
  ["logout", "Çıxış", "Sign out", "Выйти"],
  ["save", "Saxla", "Save", "Сохранить"],
  ["stamps", "Ştamp", "Stamps", "Печати"],
  ["remaining", "Qalan", "Remaining", "Осталось"],
  ["reward", "Mükafat", "Reward", "Награда"],
  ["history", "Tarixçə", "History", "История"],
  ["redeem", "Mükafat kodu al", "Get reward code", "Получить код"],
  ["contact", "Əlaqə", "Contact", "Контакты"],
  ["hours", "İş saatları", "Hours", "Часы"],
  ["hours_draft", "İş saatları hələ təsdiqlənməyib.", "Opening hours have not been confirmed yet.", "Часы работы ещё не подтверждены."],
  ["hours_always", "7/24", "Open 24/7", "Круглосуточно"],
  ["gallery_empty", "Qalereya hələ boşdur.", "The gallery is still empty.", "Галерея пока пуста."],
  ["featured", "Seçilmişlər", "Featured", "Избранное"],
  ["menu_hint", "Bu günün menyusu", "Today’s menu", "Меню на сегодня"],
  ["book_hint", "Saat seçin", "Pick a time", "Выберите время"],
  ["order_ok", "Sifariş qəbul olundu.", "The order was received.", "Заказ принят."],
  ["pay_note", "Ödəniş restoranda, masada aparılır. Onlayn ödəniş yoxdur.", "Payment happens at the table. There is no online payment.", "Оплата в ресторане, за столом. Онлайн-оплаты нет."],
  ["no_notice", "SMS və ya WhatsApp bildirişi göndərilməyib.", "No SMS or WhatsApp message was sent.", "SMS или WhatsApp не отправлялись."],
  ["otp_note", "Telefon SMS təsdiqi qoşulmayıb. Hesab e-poçt və şifrə ilə açılır.", "Phone SMS verification is not set up. The account uses email and a password.", "SMS-подтверждение не подключено. Аккаунт открывается по почте и паролю."],
  ["email_pending", "E-poçt təsdiqi açıqdır. Məktub gələnə qədər kart açılmır.", "Email confirmation is on. The card opens after you confirm the message.", "Подтверждение почты включено. Карта откроется после письма."],
  ["choose", "Variant seçin", "Choose an option", "Выберите вариант"],
  ["nothing", "Heç nə tapılmadı.", "Nothing matched.", "Ничего не найдено."],
  ["no_slots", "Bu tarix üçün boş saat yoxdur.", "No open times on this date.", "На эту дату нет свободного времени."],
  ["loading", "Yoxlanılır…", "Checking…", "Проверка…"],
  ["campaign_none", "Hal-hazırda aktiv ştamp kampaniyası yoxdur. Ətraflı məlumat üçün restorana müraciət edin.", "There is no active stamp campaign. Ask the restaurant for details.", "Сейчас нет активной кампании штампов. Подробности в ресторане."],
  ["directions", "Xəritədə aç", "Open in maps", "Открыть на карте"],
  ["instagram_note", "Rəsmi Instagram profili. Burada canlı lent yoxdur — şəkillər profilin özündə açılır.", "Official Instagram profile. This is not a live feed — photos open on the profile.", "Официальный профиль Instagram. Это не живая лента — фото открываются в профиле."],
  ["call", "Zəng", "Call", "Звонок"],
  ["whatsapp", "WhatsApp", "WhatsApp", "WhatsApp"],
  ["instagram", "Instagram", "Instagram", "Instagram"],
  ["language", "Dil", "Language", "Язык"],
  ["db_needed", "Supabase qoşulmayıb. Əməliyyat saxlanılmadı.", "Supabase is not connected. Nothing was saved.", "Supabase не подключён. Ничего не сохранено."],
  ["image_missing", "Şəkil yoxdur", "No photograph yet", "Фото пока нет"],
  ["code", "Kod", "Code", "Код"],
  ["review", "Yoxla", "Review", "Проверка"],
  ["account", "Hesabım", "My account", "Мой аккаунт"],
  ["find_us", "Ünvan", "Find us", "Адрес"],
  ["stamp_cta", "Kartımı aç", "Get my card", "Открыть карту"],
  ["invite", "Kartınızın kodu yalnız restoranda skan üçün nəzərdə tutulub.", "Your code is only for the restaurant to scan.", "Код нужен только для сканирования в ресторане."],
  ["reset", "Şifrəni sıfırla", "Reset password", "Сбросить пароль"],
  ["reset_sent", "Sorğu qəbul olundu. E-poçt xidməti açıqdırsa, məktubu yoxlayın.", "The request was accepted. Check your inbox if email delivery is enabled.", "Запрос принят. Проверьте почту, если отправка писем включена."],
  ["password_again", "Şifrəni təkrarlayın", "Confirm password", "Повторите пароль"],
  ["show_password", "Şifrəni göstər", "Show password", "Показать пароль"],
  ["hide_password", "Şifrəni gizlət", "Hide password", "Скрыть пароль"],
  ["terms", "Məxfilik qaydasını və istifadə şərtlərini qəbul edirəm.", "I accept the privacy policy and the terms.", "Я принимаю политику конфиденциальности и условия."],
  ["terms_required", "Davam etmək üçün qaydanı qəbul edin.", "Accept the terms to continue.", "Примите условия, чтобы продолжить."],
  ["password_mismatch", "Şifrələr eyni deyil.", "The passwords do not match.", "Пароли не совпадают."],
  ["auth_generic", "E-poçt və ya şifrə düzgün deyil.", "The email or password is not correct.", "Почта или пароль неверны."],
  ["signup_quiet", "Əgər ünvan yenidirsə, təsdiq məktubunu yoxlayın. Kartınız varsa, daxil olun.", "If the address is new, check for a confirmation email. If you already have a card, sign in.", "Если адрес новый, проверьте письмо. Если карта уже есть, войдите."],
  ["new_password", "Yeni şifrə", "New password", "Новый пароль"],
  ["menu_explore", "Menyuya bax", "Explore the menu", "Открыть меню"],
] as const;

export type DictKey = (typeof rows)[number][0];
export type Pack = Partial<Record<DictKey, Partial<Record<Lang, string>>>>;

const dictionary = {
  az: Object.fromEntries(rows.map((row) => [row[0], row[1]])),
  en: Object.fromEntries(rows.map((row) => [row[0], row[2]])),
  ru: Object.fromEntries(rows.map((row) => [row[0], row[3]])),
} as Record<Lang, Record<DictKey, string>>;

export function translate(lang: Lang, key: DictKey, pack?: Pack) {
  const custom = pack?.[key]?.[lang];
  if (custom && custom.trim()) return custom;
  return dictionary[lang][key] ?? dictionary.az[key];
}

export function isLang(value: string | undefined | null): value is Lang {
  return value === "az" || value === "en" || value === "ru";
}

export const translationRows = rows;
