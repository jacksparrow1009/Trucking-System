export type Locale = "en" | "ur";

export const LOCALE_COOKIE = "maripur_lang";

export function normalizeLocale(value?: string | null): Locale {
  return value === "ur" ? "ur" : "en";
}

export interface Dictionary {
  common: {
    appName: string;
    appTagline: string;
    signIn: string;
    signOut: string;
    createAccount: string;
    cancel: string;
    save: string;
    filter: string;
    search: string;
    open: string;
    edit: string;
    back: string;
    owner: string;
    clerk: string;
    active: string;
    disabled: string;
    today: string;
    karachiTime: string;
    date: string;
    status: string;
    actions: string;
    amount: string;
    notes: string;
    all: string;
    viewStatement: string;
    printPdf: string;
  };
  nav: {
    munshiDesk: string;
    newBilty: string;
    bilties: string;
    dispatchDelivery: string;
    partyKhata: string;
    payments: string;
    cashbook: string;
    trucks: string;
    parties: string;
    auditLog: string;
    orgAndStaff: string;
    deskShort: string;
    tripsShort: string;
    payShort: string;
    cashShort: string;
  };
  status: {
    booked: string;
    inTransit: string;
    delivered: string;
    cancelled: string;
    paid: string;
    partial: string;
    unpaid: string;
    commissionDirect: string;
    ownedTruck: string;
    hiredTruck: string;
    commissionOnly: string;
    dispatched: string;
    allDelivered: string;
  };
  auth: {
    staffSignIn: string;
    staffSignInDesc: string;
    email: string;
    password: string;
    signingIn: string;
    newOrgPrompt: string;
    createLoginTitle: string;
    createLoginDesc: string;
    fullName: string;
    alreadyHaveLogin: string;
    welcomeTitle: string;
    welcomeDesc: string;
    createOrgTab: string;
    joinInviteTab: string;
  };
  dashboard: {
    title: string;
    recordPayment: string;
    dispatchTruck: string;
    searchPlaceholder: string;
    searchButton: string;
    maalGaariStatus: string;
    inTransitCount: string;
    waitingAtAdda: string;
    openTripsDeliveries: string;
    khataReceivable: string;
    truckOwnerDues: string;
    viewKhataOwnerDues: string;
    expectedCashTonight: string;
    cashIn: string;
    cashOut: string;
    openCashbookClose: string;
    recentBilties: string;
    recentBiltiesDesc: string;
    allBilties: string;
    partiesOwingTitle: string;
    partiesOwingDesc: string;
    noOutstandingDues: string;
    unassigned: string;
    due: string;
  };
  bilties: {
    registerTitle: string;
    registerDesc: string;
    newTitle: string;
    newDesc: string;
    biltyNoDate: string;
    senderReceiverPayer: string;
    routeGoods: string;
    gaariNo: string;
    freightPaidDue: string;
    noMatch: string;
    allStatuses: string;
    saveAndIssue: string;
    savingBilty: string;
    stepParties: string;
    stepRouteGoods: string;
  };
  trips: {
    title: string;
    desc: string;
    newTitle: string;
    newDesc: string;
    tripNoDate: string;
    gaariDriver: string;
    arrangement: string;
    routeBilties: string;
    hireComm: string;
    openTrip: string;
    noTrips: string;
  };
  khata: {
    title: string;
    desc: string;
    totalCustomerReceivable: string;
    totalTruckOwnerPayable: string;
    outstandingDriverAdvances: string;
    customerKhataTitle: string;
    customerKhataDesc: string;
    truckOwnerDuesTitle: string;
    truckOwnerDuesDesc: string;
    driverAdvancesTitle: string;
    totalBilled: string;
    received: string;
    onAccount: string;
    balanceOwed: string;
    agreedHire: string;
    paid: string;
    balanceDueMalik: string;
    payMalik: string;
  };
  payments: {
    title: string;
    desc: string;
    newTitle: string;
    newDesc: string;
    recordPaymentBtn: string;
    receiptDate: string;
    partyPurpose: string;
    method: string;
    allocationStatus: string;
    noPayments: string;
  };
  cashbook: {
    title: string;
    desc: string;
    openingCash: string;
    cashReceived: string;
    cashPaid: string;
    expectedClosing: string;
    nightlyCountTitle: string;
    nightlyCountDesc: string;
    cashTxTitle: string;
    cashTxDesc: string;
    nonCashTitle: string;
    nonCashDesc: string;
    historyTitle: string;
    historyDesc: string;
    recordEntry: string;
    go: string;
  };
  directories: {
    trucksTitle: string;
    trucksDesc: string;
    partiesTitle: string;
    partiesDesc: string;
    settingsTitle: string;
    settingsDesc: string;
    auditTitle: string;
    auditDesc: string;
  };
}

export const TRANSLATIONS: Record<Locale, Dictionary> = {
  en: {
    common: {
      appName: "Maripur Adda TMS",
      appTagline: "Bilty, Gaari Dispatch, Party Khata & Cashbook — Karachi",
      signIn: "Sign In",
      signOut: "Sign Out",
      createAccount: "Create Account",
      cancel: "Cancel",
      save: "Save",
      filter: "Filter",
      search: "Search",
      open: "Open",
      edit: "Edit",
      back: "Back",
      owner: "Owner",
      clerk: "Clerk",
      active: "Active",
      disabled: "Disabled",
      today: "Today",
      karachiTime: "Asia/Karachi (PKR)",
      date: "Date",
      status: "Status",
      actions: "Actions",
      amount: "Amount",
      notes: "Notes",
      all: "All",
      viewStatement: "Statement",
      printPdf: "Print / Save PDF",
    },
    nav: {
      munshiDesk: "Munshi Desk",
      newBilty: "New Bilty",
      bilties: "Bilties",
      dispatchDelivery: "Dispatch & Delivery",
      partyKhata: "Party Khata",
      payments: "Payments",
      cashbook: "Cashbook",
      trucks: "Gaaris (Fleet)",
      parties: "Parties",
      auditLog: "Audit Log",
      orgAndStaff: "Organization & Staff",
      deskShort: "Desk",
      tripsShort: "Trips",
      payShort: "Pay",
      cashShort: "Cash",
    },
    status: {
      booked: "Booked (At Adda)",
      inTransit: "In Transit",
      delivered: "Delivered",
      cancelled: "Cancelled",
      paid: "Paid",
      partial: "Partial",
      unpaid: "Unpaid",
      commissionDirect: "Direct to Malik (Comm.)",
      ownedTruck: "Owned Gaari",
      hiredTruck: "Hired Gaari",
      commissionOnly: "Commission Only",
      dispatched: "Dispatched",
      allDelivered: "All Delivered",
    },
    auth: {
      staffSignIn: "Staff Sign In",
      staffSignInDesc: "Each Owner and Munshi (Clerk) uses their individual login.",
      email: "Email",
      password: "Password",
      signingIn: "Signing in...",
      newOrgPrompt: "New transport organization or invited clerk?",
      createLoginTitle: "Create Individual Login",
      createLoginDesc: "Set up your transport organization or join with an owner's invite code.",
      fullName: "Full Name",
      alreadyHaveLogin: "Already have a login?",
      welcomeTitle: "Welcome to Maripur Adda TMS",
      welcomeDesc:
        "Create your private transport organization workspace or join an existing organization as staff.",
      createOrgTab: "Create Organization",
      joinInviteTab: "Join with Invite Code",
    },
    dashboard: {
      title: "Munshi Desk",
      recordPayment: "Record Payment",
      dispatchTruck: "Dispatch Gaari",
      searchPlaceholder: "Find maal: search by Bilty No., party name, Gaari Number, or destination...",
      searchButton: "Search Maal & Gaari",
      maalGaariStatus: "Maal & Gaari Status",
      inTransitCount: "In Transit",
      waitingAtAdda: "booked at adda waiting for dispatch",
      openTripsDeliveries: "Open Trips & Confirm Delivery",
      khataReceivable: "Party Khata Receivable",
      truckOwnerDues: "Truck Owner Dues",
      viewKhataOwnerDues: "View Party Khata & Owner Dues",
      expectedCashTonight: "Expected Cash in Drawer Tonight",
      cashIn: "In",
      cashOut: "Out",
      openCashbookClose: "Open Cashbook & Close Drawer",
      recentBilties: "Recent Bilties",
      recentBiltiesDesc: "Where each party's maal is and which gaari carried it",
      allBilties: "All Bilties",
      partiesOwingTitle: "Parties Owing Freight",
      partiesOwingDesc: "Click a party to view full dated Khata",
      noOutstandingDues: "No outstanding customer freight dues right now.",
      unassigned: "Unassigned",
      due: "Due",
    },
    bilties: {
      registerTitle: "Bilties Register",
      registerDesc: "Search by Bilty No., party, Gaari Number, destination, or date.",
      newTitle: "New Bilty",
      newDesc: "A unique Bilty No. is issued atomically when the server confirms your booking.",
      biltyNoDate: "Bilty No. / Date",
      senderReceiverPayer: "Sender → Receiver (Payer)",
      routeGoods: "Route & Maal",
      gaariNo: "Gaari Number",
      freightPaidDue: "Freight / Paid / Due",
      noMatch: "No bilties match your search.",
      allStatuses: "All Statuses",
      saveAndIssue: "Save & Issue Bilty",
      savingBilty: "Saving & Issuing Bilty...",
      stepParties: "1. Parties (Sender, Receiver & Freight Payer)",
      stepRouteGoods: "2. Route, Goods & Freight",
    },
    trips: {
      title: "Dispatch & Delivery Trips",
      desc: "Track which gaari carries each bilty, confirm individual deliveries, and settle owned, hired, or commission trips.",
      newTitle: "Dispatch a Gaari",
      newDesc: "Pick a saved gaari to auto-fill driver & Malik, or enter any gaari number manually.",
      tripNoDate: "Trip # / Date",
      gaariDriver: "Gaari Number & Driver",
      arrangement: "Arrangement",
      routeBilties: "Route & Bilties",
      hireComm: "Hire / Comm.",
      openTrip: "Open Trip",
      noTrips: "No trips dispatched yet.",
    },
    khata: {
      title: "Party Khata & Truck Owner Dues",
      desc: "Customer receivables, truck-owner payables, and driver advances are tracked separately.",
      totalCustomerReceivable: "Total Customer Freight Receivable",
      totalTruckOwnerPayable: "Total Truck Owner Dues Payable",
      outstandingDriverAdvances: "Outstanding Driver Cash Advances",
      customerKhataTitle: "Customer Party Khata",
      customerKhataDesc:
        "Click any party to view dated entries, running balance, and unallocated on-account receipts.",
      truckOwnerDuesTitle: "Truck Owner Dues (Hired Gaaris)",
      truckOwnerDuesDesc: "Hire agreed with outside truck owners (Maliks) vs paid and balance due.",
      driverAdvancesTitle: "Driver Cash Advances (Owned Gaaris)",
      totalBilled: "Total Billed",
      received: "Received",
      onAccount: "Unallocated (On Account)",
      balanceOwed: "Balance Owed",
      agreedHire: "Agreed Hire",
      paid: "Paid",
      balanceDueMalik: "Balance Due to Malik",
      payMalik: "Pay Malik",
    },
    payments: {
      title: "Payments & Receipts",
      desc: "Posted financial history is preserved. Corrections require an Owner-approved linked reversal.",
      newTitle: "Record Payment / Receipt",
      newDesc: "Payments and bilty allocations are saved atomically with duplicate-retry protection.",
      recordPaymentBtn: "Record Payment",
      receiptDate: "Receipt # / Date",
      partyPurpose: "Party & Purpose",
      method: "Method",
      allocationStatus: "Allocation / Status",
      noPayments: "No payments or receipts recorded yet.",
    },
    cashbook: {
      title: "Cashbook",
      desc: '"How much cash should be in the drawer tonight?" Bank transfers stay out of the drawer total.',
      openingCash: "Opening Cash",
      cashReceived: "Cash Received (+)",
      cashPaid: "Cash Paid (−)",
      expectedClosing: "Expected Closing Cash",
      nightlyCountTitle: "Nightly Cash Drawer Count & Closing",
      nightlyCountDesc:
        "Compare counted notes against expected closing cash to record any shortage or excess.",
      cashTxTitle: "Cash Drawer Transactions",
      cashTxDesc: "Only Cash entries included in drawer totals above.",
      nonCashTitle: "Non-Cash Movements Today — Excluded from Drawer",
      nonCashDesc:
        "Bank transfers, cheques, and mobile wallets update Party Khata and Truck Owner Dues without changing cash in the drawer.",
      historyTitle: "Recent Cashbook Closings History",
      historyDesc: "Audit past drawer counts and shortages/excesses across days. Click any date to inspect.",
      recordEntry: "Record Entry",
      go: "Go",
    },
    directories: {
      trucksTitle: "Gaari & Fleet Register",
      trucksDesc:
        "Save owned, hired, and commission gaaris with their Malik and default driver for instant auto-fill when dispatching.",
      partiesTitle: "Parties & Contacts",
      partiesDesc: "Manage senders, receivers, account customers, truck owners (Maliks), and drivers.",
      settingsTitle: "Organization, Staff & Labels",
      settingsDesc:
        "Manage your transport organization, staff permissions, printable document wording, and ledger exports.",
      auditTitle: "Owner Audit Log",
      auditDesc:
        "Every bilty, dispatch, delivery, payment, linked reversal, cancellation, and drawer closing attributed to individual staff logins (Asia/Karachi time).",
    },
  },
  ur: {
    common: {
      appName: "ماڑی پور اڈہ ٹی ایم ایس",
      appTagline: "بلٹی، گاڑی روانگی، پارٹی کھاتہ اور کیش بک — کراچی",
      signIn: "سائن ان کریں",
      signOut: "سائن آؤٹ",
      createAccount: "اکاؤنٹ بنائیں",
      cancel: "منسوخ",
      save: "محفوظ کریں",
      filter: "فلٹر",
      search: "تلاش",
      open: "کھولیں",
      edit: "ترمیم",
      back: "واپس",
      owner: "مالک",
      clerk: "منشی / کلرک",
      active: "فعال",
      disabled: "غیر فعال",
      today: "آج",
      karachiTime: "کراچی وقت (روپے)",
      date: "تاریخ",
      status: "حالت",
      actions: "کارروائی",
      amount: "رقم",
      notes: "تفصیل / نوٹ",
      all: "تمام",
      viewStatement: "کھاتہ دیکھیں",
      printPdf: "پرنٹ / پی ڈی ایف",
    },
    nav: {
      munshiDesk: "منشی ڈیسک",
      newBilty: "نئی بلٹی",
      bilties: "بلٹیاں",
      dispatchDelivery: "روانگی اور ڈلیوری",
      partyKhata: "پارٹی کھاتہ",
      payments: "وصولی اور ادائیگی",
      cashbook: "کیش بک",
      trucks: "گاڑیاں (فلیٹ)",
      parties: "پارٹیاں",
      auditLog: "آڈٹ لاگ",
      orgAndStaff: "تنظیم اور عملہ",
      deskShort: "ڈیسک",
      tripsShort: "گاڑیاں",
      payShort: "ادائیگی",
      cashShort: "کیش",
    },
    status: {
      booked: "بک شدہ (اڈے پر)",
      inTransit: "راستے میں",
      delivered: "ڈلیور ہو گیا",
      cancelled: "منسوخ",
      paid: "ادا شدہ",
      partial: "جزوی ادا",
      unpaid: "بقایا",
      commissionDirect: "مالک کو براہِ راست (کمیشن)",
      ownedTruck: "اپنی گاڑی",
      hiredTruck: "کرایہ کی گاڑی",
      commissionOnly: "صرف کمیشن",
      dispatched: "روانہ",
      allDelivered: "مکمل ڈلیور",
    },
    auth: {
      staffSignIn: "عملہ سائن ان",
      staffSignInDesc: "ہر مالک اور منشی اپنے ذاتی لاگ ان سے داخل ہوں۔",
      email: "ای میل",
      password: "پاس ورڈ",
      signingIn: "سائن ان ہو رہا ہے...",
      newOrgPrompt: "نئی ٹرانسپورٹ تنظیم یا مدعو منشی؟",
      createLoginTitle: "ذاتی لاگ ان بنائیں",
      createLoginDesc: "اپنی ٹرانسپورٹ تنظیم بنائیں یا مالک کے دعوت نامہ کوڈ سے شامل ہوں۔",
      fullName: "پورا نام",
      alreadyHaveLogin: "پہلے سے اکاؤنٹ ہے؟",
      welcomeTitle: "ماڑی پور اڈہ ٹی ایم ایس میں خوش آمدید",
      welcomeDesc: "اپنی نجی ٹرانسپورٹ تنظیم بنائیں یا موجودہ تنظیم میں عملے کے طور پر شامل ہوں۔",
      createOrgTab: "نئی تنظیم بنائیں",
      joinInviteTab: "دعوت نامہ کوڈ سے شامل ہوں",
    },
    dashboard: {
      title: "منشی ڈیسک",
      recordPayment: "وصولی / ادائیگی درج کریں",
      dispatchTruck: "گاڑی روانہ کریں",
      searchPlaceholder: "مال تلاش کریں: بلٹی نمبر، پارٹی کا نام، گاڑی نمبر یا شہر لکھیں...",
      searchButton: "مال اور گاڑی تلاش کریں",
      maalGaariStatus: "مال اور گاڑی کی صورتحال",
      inTransitCount: "راستے میں",
      waitingAtAdda: "بلٹیاں اڈے پر روانگی کی منتظر",
      openTripsDeliveries: "ٹرپس کھولیں اور ڈلیوری درج کریں",
      khataReceivable: "پارٹی کھاتہ (واجب الوصول)",
      truckOwnerDues: "مالکِ گاڑی کا بقایا",
      viewKhataOwnerDues: "پارٹی کھاتہ اور گاڑی بقایا دیکھیں",
      expectedCashTonight: "آج رات دراز میں متوقع کیش",
      cashIn: "آمد",
      cashOut: "خرچ",
      openCashbookClose: "کیش بک کھولیں اور دراز بند کریں",
      recentBilties: "حالیہ بلٹیاں",
      recentBiltiesDesc: "کس پارٹی کا مال کہاں ہے اور کس گاڑی میں روانہ ہوا",
      allBilties: "تمام بلٹیاں",
      partiesOwingTitle: "بقایا دار پارٹیاں",
      partiesOwingDesc: "مکمل تاریخ وار کھاتہ دیکھنے کے لیے پارٹی پر کلک کریں",
      noOutstandingDues: "اس وقت کسی پارٹی پر کرایہ بقایا نہیں ہے۔",
      unassigned: "ابھی گاڑی مقرر نہیں",
      due: "بقایا",
    },
    bilties: {
      registerTitle: "بلٹی رجسٹر",
      registerDesc: "بلٹی نمبر، پارٹی، گاڑی نمبر، منزل یا تاریخ سے تلاش کریں۔",
      newTitle: "نئی بلٹی",
      newDesc: "سرور کی تصدیق کے بعد خودکار منفرد بلٹی نمبر جاری ہوگا۔",
      biltyNoDate: "بلٹی نمبر / تاریخ",
      senderReceiverPayer: "بھیجنے والا ← وصول کنندہ (ادا کنندہ)",
      routeGoods: "روٹ اور تفصیلِ مال",
      gaariNo: "گاڑی نمبر",
      freightPaidDue: "کرایہ / وصول / بقایا",
      noMatch: "تلاش کے مطابق کوئی بلٹی نہیں ملی۔",
      allStatuses: "تمام حالات",
      saveAndIssue: "محفوظ کریں اور بلٹی جاری کریں",
      savingBilty: "بلٹی محفوظ ہو رہی ہے...",
      stepParties: "1. پارٹیاں (بھیجنے والا، وصول کنندہ اور کرایہ ادا کنندہ)",
      stepRouteGoods: "2. روٹ، مال کی تفصیل اور کرایہ",
    },
    trips: {
      title: "گاڑی روانگی اور ڈلیوری ٹرپس",
      desc: "ہر گاڑی کا مال، انفرادی ڈلیوری کی تصدیق، اور اپنی، کرایہ یا کمیشن گاڑیوں کا حساب۔",
      newTitle: "گاڑی روانہ کریں",
      newDesc: "محفوظ گاڑی منتخب کریں یا نیا گاڑی نمبر درج کریں۔",
      tripNoDate: "ٹرپ نمبر / تاریخ",
      gaariDriver: "گاڑی نمبر اور ڈرائیور",
      arrangement: "نوعیت",
      routeBilties: "روٹ اور بلٹیاں",
      hireComm: "کرایہ / کمیشن",
      openTrip: "ٹرپ کھولیں",
      noTrips: "ابھی تک کوئی گاڑی روانہ نہیں کی گئی۔",
    },
    khata: {
      title: "پارٹی کھاتہ اور مالکِ گاڑی کا بقایا",
      desc: "گاہکوں کا کرایہ، باہر کی گاڑیوں کا بقایا اور ڈرائیور ایڈوانس الگ الگ درج ہیں۔",
      totalCustomerReceivable: "کل واجب الوصول کرایہ (پارٹیاں)",
      totalTruckOwnerPayable: "کل واجب الادا کرایہ (مالکِ گاڑی)",
      outstandingDriverAdvances: "ڈرائیور کیش ایڈوانس (بقایا)",
      customerKhataTitle: "پارٹی کھاتہ (گاہک)",
      customerKhataDesc:
        "تاریخ وار کھاتہ، چلتا بیلنس اور ایڈوانس (آن اکاؤنٹ) رسیدیں دیکھنے کے لیے پارٹی کھولیں۔",
      truckOwnerDuesTitle: "مالکِ گاڑی کا بقایا (کرایہ کی گاڑیاں)",
      truckOwnerDuesDesc: "طے شدہ کرایہ، ادا شدہ رقم اور مالکِ گاڑی کا بقایا۔",
      driverAdvancesTitle: "ڈرائیور کیش ایڈوانس (اپنی گاڑیاں)",
      totalBilled: "کل بل",
      received: "وصول شدہ",
      onAccount: "آن اکاؤنٹ (غیر مختص)",
      balanceOwed: "بقایا ذمہ",
      agreedHire: "طے شدہ کرایہ",
      paid: "ادا شدہ",
      balanceDueMalik: "مالکِ گاڑی کا بقایا",
      payMalik: "مالک کو ادائیگی",
    },
    payments: {
      title: "وصولیاں اور ادائیگیاں",
      desc: "درج شدہ مالی ریکارڈ محفوظ رہتا ہے۔ درستگی کے لیے صرف مالک ریورسل اندراج کر سکتا ہے۔",
      newTitle: "وصولی یا ادائیگی درج کریں",
      newDesc: "ادائیگی اور بلٹی تقسیم ایک ساتھ محفوظ ہوتی ہے؛ دوبارہ کلک پر ڈبل اندراج نہیں ہوتا۔",
      recordPaymentBtn: "نئی وصولی / ادائیگی",
      receiptDate: "رسید نمبر / تاریخ",
      partyPurpose: "پارٹی اور مد",
      method: "طریقہ",
      allocationStatus: "تقسیم / حالت",
      noPayments: "ابھی تک کوئی وصولی یا ادائیگی درج نہیں ہوئی۔",
    },
    cashbook: {
      title: "کیش بک",
      desc: "«آج رات دراز میں کتنا کیش ہونا چاہیے؟» بینک ٹرانسفر دراز کے کیش میں شامل نہیں ہوتے۔",
      openingCash: "اوپننگ کیش",
      cashReceived: "کیش آمد (+)",
      cashPaid: "کیش ادائیگی (−)",
      expectedClosing: "متوقع کلوزنگ کیش",
      nightlyCountTitle: "رات کی کیش گنتی اور کلوزنگ",
      nightlyCountDesc: "دراز میں موجود اصل نقد گن کر درج کریں تاکہ کمی یا زیادتی کا فرق معلوم ہو۔",
      cashTxTitle: "آج کے نقد (کیش) اندراجات",
      cashTxDesc: "اوپر دراز کے حساب میں صرف نقد اندراجات شامل ہیں۔",
      nonCashTitle: "آج کے غیر نقد (بینک / ڈیجیٹل) اندراجات — دراز سے الگ",
      nonCashDesc:
        "بینک ٹرانسفر، چیک اور ایزی پیسہ/جاز کیش پارٹی کھاتہ اپ ڈیٹ کرتے ہیں، دراز کا کیش نہیں بدلتے۔",
      historyTitle: "گزشتہ کیش بک کلوزنگ ریکارڈ",
      historyDesc: "پچھلے دنوں کی گنتی اور فرق دیکھنے کے لیے تاریخ پر کلک کریں۔",
      recordEntry: "نیا اندراج",
      go: "دیکھیں",
    },
    directories: {
      trucksTitle: "گاڑی اور فلیٹ رجسٹر",
      trucksDesc:
        "اپنی، کرایہ کی اور کمیشن گاڑیاں مالک اور ڈرائیور کے ساتھ محفوظ کریں تاکہ روانگی پر خودکار بھری جائیں۔",
      partiesTitle: "پارٹیاں اور رابطے",
      partiesDesc: "بھیجنے والے، وصول کنندہ، کھاتہ دار پارٹیاں، مالکِ گاڑی اور ڈرائیورز کے رابطے۔",
      settingsTitle: "تنظیم، عملہ اور لیبلز",
      settingsDesc: "تنظیم کی تفصیلات، عملے کے اختیارات، پرنٹ لیبلز اور مکمل لیجر ایکسپورٹ۔",
      auditTitle: "مالک آڈٹ لاگ",
      auditDesc:
        "ہر بلٹی، روانگی، ڈلیوری، ادائیگی، ریورسل، منسوخی اور کیش کلوزنگ کا عملہ وار ریکارڈ (کراچی وقت)۔",
    },
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.en;
}
