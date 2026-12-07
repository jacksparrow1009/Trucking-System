import type { Locale } from "@/lib/i18n/translations";

export interface FormDictionary {
  common: {
    cancel: string;
    saving: string;
    retrySave: string;
    optional: string;
    notes: string;
    dateKarachi: string;
    amountPkr: string;
    phone: string;
    city: string;
    address: string;
    noMatches: string;
    fill: string;
    fullDue: string;
  };
  quickParty: {
    trigger: string;
    title: string;
    desc: string;
    nameLabel: string;
    namePlaceholder: string;
    typeLabel: string;
    typeCustomer: string;
    typeTruckOwner: string;
    typeDriver: string;
    typeBoth: string;
    cityPlaceholder: string;
    saveBtn: string;
  };
  biltyForm: {
    step1Title: string;
    step1Desc: string;
    addPartyBtn: string;
    addSenderBtn: string;
    addReceiverBtn: string;
    addPayerBtn: string;
    senderLabel: string;
    receiverLabel: string;
    senderPlaceholder: string;
    receiverPlaceholder: string;
    senderPhone: string;
    receiverPhone: string;
    whoPays: string;
    payerSender: string;
    payerReceiver: string;
    payerOther: string;
    otherPayerLabel: string;
    otherPayerPlaceholder: string;
    step2Title: string;
    bookingDate: string;
    origin: string;
    destination: string;
    destinationPlaceholder: string;
    goodsDesc: string;
    goodsPlaceholder: string;
    packages: string;
    weightKg: string;
    agreedFreight: string;
    notesLabel: string;
    notesPlaceholder: string;
    submitBtn: string;
    submittingBtn: string;
    issuedPrefix: string;
    printBtn: string;
    recordPayBtn: string;
    viewDetailsBtn: string;
    bookAnotherBtn: string;
  };
  tripForm: {
    step1Title: string;
    step1Desc: string;
    savedTruckLabel: string;
    savedTruckManual: string;
    hiredTitle: string;
    hiredDesc: string;
    ownedTitle: string;
    ownedDesc: string;
    commTitle: string;
    commDesc: string;
    dispatchDate: string;
    truckNo: string;
    driverName: string;
    driverPhone: string;
    routeOrigin: string;
    routeDestination: string;
    truckOwnerLabel: string;
    addMalikBtn: string;
    truckOwnerPlaceholder: string;
    agreedHire: string;
    driverPartyLabel: string;
    driverPartyNone: string;
    ownedHelper: string;
    commAmount: string;
    commPayer: string;
    commPayerPlaceholder: string;
    commRule: string;
    dispatchNotes: string;
    step2Title: string;
    step2Desc: string;
    noUnassigned: string;
    createFirstBilty: string;
    stopNo: string;
    stopCity: string;
    submitBtn: string;
    submittingBtn: string;
    retryBtn: string;
  };
  deliveryForm: {
    title: string;
    confirmedMsg: string;
    receivedBy: string;
    receivedByPlaceholder: string;
    deliveredAt: string;
    photoLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    submitBtn: string;
    submittingBtn: string;
  };
  tripExpenseForm: {
    title: string;
    helper: string;
    date: string;
    category: string;
    catDiesel: string;
    catToll: string;
    catBhatta: string;
    catRepair: string;
    catLoading: string;
    catChallan: string;
    catOther: string;
    description: string;
    descPlaceholder: string;
    fundedFrom: string;
    fromAdvance: string;
    fromOrgDirect: string;
    payMethod: string;
    addBtn: string;
  };
  paymentForm: {
    detailsTitle: string;
    detailsDesc: string;
    purposeLabel: string;
    purposeCustomerFreight: string;
    purposeTruckHire: string;
    purposeCommission: string;
    purposeDriverAdvance: string;
    purposeDriverReturn: string;
    purposeTripExpenseDirect: string;
    purposeOrgExpense: string;
    purposeOther: string;
    flowLabel: string;
    flowReceipt: string;
    flowPayout: string;
    methodLabel: string;
    methodCash: string;
    methodBank: string;
    methodCheque: string;
    methodDigital: string;
    partyLabel: string;
    malikLabel: string;
    driverLinkLabel: string;
    partyPlaceholder: string;
    tripLabel: string;
    tripNone: string;
    refNo: string;
    allocTitle: string;
    allocDesc: string;
    autoFillBtn: string;
    noOpenBilties: string;
    allocatedLabel: string;
    unallocatedLabel: string;
    exceedsWarning: string;
    submitBtn: string;
    submittingBtn: string;
    confirmedReceipt: string;
    confirmedPayment: string;
    printRasidBtn: string;
    viewRegisterBtn: string;
    openKhataBtn: string;
    viewCashbookBtn: string;
    recordAnotherBtn: string;
    allocateTitle: string;
    allocateBtn: string;
    confirmAllocBtn: string;
    reverseBtn: string;
    reverseTitle: string;
    reverseDesc: string;
    reverseReason: string;
    postReversalBtn: string;
    cancelBiltyBtn: string;
    cancelBiltyTitle: string;
    cancelBiltyDesc: string;
    cancelReason: string;
    keepActiveBtn: string;
    confirmCancelBtn: string;
  };
  cashbookForm: {
    actualCountLabel: string;
    actualCountPlaceholder: string;
    differenceLabel: string;
    enterCountHint: string;
    exactMatch: string;
    shortage: string;
    excess: string;
    notesLabel: string;
    notesPlaceholder: string;
    closeBtn: string;
    closingBtn: string;
  };
  directoriesForm: {
    registerTruckTitle: string;
    editTruckTitle: string;
    truckDesc: string;
    regNoLabel: string;
    defaultArrangement: string;
    vehicleType: string;
    truckOwner: string;
    ownedByOrg: string;
    defaultDriverName: string;
    defaultDriverPhone: string;
    saveTruckBtn: string;
    updateTruckBtn: string;
    cancelEdit: string;
    savedTrucksTitle: string;
    searchTrucks: string;
    addPartyTitle: string;
    editPartyTitle: string;
    partyDesc: string;
    partyName: string;
    partyType: string;
    phoneWhatsApp: string;
    addressShop: string;
    addPartyBtn: string;
    updatePartyBtn: string;
    partiesListTitle: string;
    searchParties: string;
    allTypes: string;
    khataBtn: string;
    editBtn: string;
  };
  settingsForm: {
    exportTitle: string;
    exportDesc: string;
    exportBtn: string;
    ownerOnly: string;
    staffTitle: string;
    staffDesc: string;
    makeClerk: string;
    makeOwner: string;
    disable: string;
    enable: string;
    inviteTitle: string;
    fullName: string;
    phone: string;
    email: string;
    role: string;
    roleClerk: string;
    roleOwner: string;
    generateInviteBtn: string;
    pendingInvitesTitle: string;
    copyCode: string;
    copied: string;
    profileTitle: string;
    profileDesc: string;
    orgName: string;
    addaLocation: string;
    orgPhone: string;
    biltyPrefix: string;
    orgAddress: string;
    customLabelsTitle: string;
    saveSettingsBtn: string;
  };
  onboardingForm: {
    newOrgTitle: string;
    newOrgDesc: string;
    orgNameLabel: string;
    ownerNameLabel: string;
    contactPhone: string;
    hqLocation: string;
    biltyPrefix: string;
    openingCash: string;
    createOrgBtn: string;
    creatingOrgBtn: string;
    acceptInviteTitle: string;
    acceptInviteDesc: string;
    inviteCodeLabel: string;
    displayNameLabel: string;
    joinOrgBtn: string;
    joiningOrgBtn: string;
    signupRegisterTitle: string;
    signupRegisterDesc: string;
    passwordMinLabel: string;
    creatingAccountBtn: string;
  };
}

export const FORM_TRANSLATIONS: Record<Locale, FormDictionary> = {
  en: {
    common: {
      cancel: "Cancel",
      saving: "Saving...",
      retrySave: "Retry Save",
      optional: "optional",
      notes: "Notes",
      dateKarachi: "Date (Karachi)",
      amountPkr: "Amount (PKR)",
      phone: "Phone",
      city: "City",
      address: "Address",
      noMatches: 'No matching parties. Use "+ Add" above to create one.',
      fill: "Fill",
      fullDue: "Full Due",
    },
    quickParty: {
      trigger: "+ Quick Add Party",
      title: "Quick Add Party",
      desc: "Add a sender, receiver, customer, truck owner, or driver without leaving this screen.",
      nameLabel: "Party Name *",
      namePlaceholder: "e.g. Al-Falah Trading Co.",
      typeLabel: "Type",
      typeCustomer: "Customer / Party",
      typeTruckOwner: "Truck Owner (Malik)",
      typeDriver: "Driver",
      typeBoth: "Customer & Truck Owner",
      cityPlaceholder: "e.g. Karachi, Multan, Lahore",
      saveBtn: "Save Party",
    },
    biltyForm: {
      step1Title: "1. Parties (Sender, Receiver & Freight Payer)",
      step1Desc: "Use Tab to move quickly between fields or add a new party inline.",
      addPartyBtn: "+ Quick Add Party",
      addSenderBtn: "+ Add Sender",
      addReceiverBtn: "+ Add Receiver",
      addPayerBtn: "+ Add Payer",
      senderLabel: "Sender (Bhejne Wala)",
      receiverLabel: "Receiver (Wasool Karne Wala)",
      senderPlaceholder: "Type sender name, city, or phone...",
      receiverPlaceholder: "Type receiver name, city, or phone...",
      senderPhone: "Sender Phone (optional)",
      receiverPhone: "Receiver Phone (optional)",
      whoPays: "Who Pays Freight? *",
      payerSender: "Sender pays",
      payerReceiver: "Receiver pays (To-Pay)",
      payerOther: "Another Account Customer",
      otherPayerLabel: "Freight Payer",
      otherPayerPlaceholder: "Type account customer name...",
      step2Title: "2. Route, Goods & Freight",
      bookingDate: "Booking Date (Karachi) *",
      origin: "Origin *",
      destination: "Destination *",
      destinationPlaceholder: "e.g. Multan, Lahore, Quetta",
      goodsDesc: "Goods Description (Maal)",
      goodsPlaceholder: "e.g. 120 bags fertilizers / textile cartons / auto parts",
      packages: "Packages (Nag / Adad)",
      weightKg: "Weight in kg (optional)",
      agreedFreight: "Agreed Freight (Kiraya) (PKR) *",
      notesLabel: "Notes / Special Instructions (optional)",
      notesPlaceholder: "e.g. Unload at Ghalla Mandi Gate 2",
      submitBtn: "Save & Issue Bilty",
      submittingBtn: "Saving & Issuing Bilty...",
      issuedPrefix: "Issued",
      printBtn: "Print / Save PDF",
      recordPayBtn: "Record Payment",
      viewDetailsBtn: "View Details",
      bookAnotherBtn: "Book Another Bilty",
    },
    tripForm: {
      step1Title: "1. Arrangement & Gaari Number",
      step1Desc:
        "Choose whether this trip uses an Owned truck, a Hired outside truck, or Commission-only.",
      savedTruckLabel: "Quick-Select Saved Gaari (Auto-Fill)",
      savedTruckManual: "-- Enter manually or pick a saved gaari --",
      hiredTitle: "Hired Truck",
      hiredDesc: "Agree hire with outside Malik; track paid & balance due",
      ownedTitle: "Owned Truck",
      ownedDesc: "Company gaari; track driver advances & trip expenses",
      commTitle: "Commission Only",
      commDesc: "Customer pays Malik directly; only commission enters accounts",
      dispatchDate: "Dispatch Date (Karachi) *",
      truckNo: "Gaari Number *",
      driverName: "Driver Name *",
      driverPhone: "Driver Phone",
      routeOrigin: "Route Origin *",
      routeDestination: "Route Destination(s) *",
      truckOwnerLabel: "Truck Owner (Malik) *",
      addMalikBtn: "+ Add Malik",
      truckOwnerPlaceholder: "Type truck owner (Malik) name...",
      agreedHire: "Agreed Truck Hire (PKR) *",
      driverPartyLabel: "Driver Party Account (optional)",
      driverPartyNone: "None / Track on Trip",
      ownedHelper:
        "After dispatching, open the trip to issue driver cash advances, record diesel/toll expenses, and settle returned cash without double counting.",
      commAmount: "Organization Commission (PKR) *",
      commPayer: "Who Owes Commission?",
      commPayerPlaceholder: "Type party owing commission...",
      commRule:
        "Commission-only rule: Customer pays the truck owner directly. Attached bilties will NOT enter customer freight receivables; only the agreed commission above enters the organization's accounts.",
      dispatchNotes: "Dispatch Notes (optional)",
      step2Title: "2. Attach Bilties to This Gaari",
      step2Desc:
        "Only unassigned bookings are shown — a bilty cannot be placed on two active trips at once.",
      noUnassigned: "No unassigned bilties available.",
      createFirstBilty: "Create a new bilty first",
      stopNo: "Stop #",
      stopCity: "Stop City",
      submitBtn: "Dispatch Gaari",
      submittingBtn: "Dispatching Gaari...",
      retryBtn: "Retry Dispatch",
    },
    deliveryForm: {
      title: "Confirm Delivery for",
      confirmedMsg: "Delivery confirmed. Other bookings on this truck remain open.",
      receivedBy: "Received By (Name) *",
      receivedByPlaceholder: "Name of person who received maal",
      deliveredAt: "Delivery Time (Karachi) *",
      photoLabel: "Signed Receipt Photo / PDF (optional, private)",
      notesLabel: "Delivery Notes (optional)",
      notesPlaceholder: "e.g. All 120 bags received in good condition",
      submitBtn: "Mark Delivered",
      submittingBtn: "Confirming Delivery...",
    },
    tripExpenseForm: {
      title: "Record Owned-Gaari Trip Expense",
      helper:
        'Choosing "From Driver Advance" reduces the driver\'s outstanding advance without taking cash out of the drawer a second time.',
      date: "Date",
      category: "Category",
      catDiesel: "Diesel / Fuel",
      catToll: "Toll / Motorway",
      catBhatta: "Driver Bhatta / Food",
      catRepair: "Repair / Tyre",
      catLoading: "Loading / Unloading",
      catChallan: "Challan / Barrier",
      catOther: "Other",
      description: "Description / Receipt Note *",
      descPlaceholder: "e.g. PSO Moro 45L Diesel slip #442",
      fundedFrom: "Funded From",
      fromAdvance: "From Driver Advance (Settles Advance)",
      fromOrgDirect: "Paid Directly by Organization",
      payMethod: "Payment Method",
      addBtn: "Add Trip Expense",
    },
    paymentForm: {
      detailsTitle: "Payment Details",
      detailsDesc:
        "Cash affects tonight's drawer total. Bank transfers, cheques, and mobile wallets update party/owner balances and stay out of the cash drawer.",
      purposeLabel: "Purpose *",
      purposeCustomerFreight: "Customer Freight Payment (Received from Party)",
      purposeTruckHire: "Truck Owner Hire Payment (Paid to Malik)",
      purposeCommission: "Commission Receipt (Commission-Only Trip)",
      purposeDriverAdvance: "Driver Cash Advance (Owned Gaari Trip)",
      purposeDriverReturn: "Driver Unused Advance Returned (Owned Gaari)",
      purposeTripExpenseDirect: "Direct Trip Expense (Paid by Organization)",
      purposeOrgExpense: "General Adda / Organization Expense",
      purposeOther: "Other Cash / Bank Entry",
      flowLabel: "Money Flow *",
      flowReceipt: "Received IN (to Organization)",
      flowPayout: "Paid OUT (from Organization)",
      methodLabel: "Payment Method *",
      methodCash: "Cash (Drawer)",
      methodBank: "Bank Transfer (Out of Cash Drawer)",
      methodCheque: "Cheque (Out of Cash Drawer)",
      methodDigital: "JazzCash / EasyPaisa (Out of Cash Drawer)",
      partyLabel: "Party / Customer",
      malikLabel: "Truck Owner (Malik) *",
      driverLinkLabel: "Driver (optional party link)",
      partyPlaceholder: "Type party or truck owner name...",
      tripLabel: "Linked Trip / Gaari (recommended for Hire / Advance / Comm.)",
      tripNone: "No trip selected",
      refNo: "Bank / Cheque / Slip Ref # (optional)",
      allocTitle: "Allocate to Bilties (Optional — or Leave On Account)",
      allocDesc:
        "Split this receipt across one or more open bilties, or leave any remainder on account to allocate later.",
      autoFillBtn: "Auto-Fill Oldest First",
      noOpenBilties:
        "No unpaid bilties found for this party. The entire amount will be recorded on account and can be allocated to future bilties later.",
      allocatedLabel: "Allocated",
      unallocatedLabel: "Unallocated (On Account)",
      exceedsWarning: "Exceeds payment amount!",
      submitBtn: "Save & Post Payment",
      submittingBtn: "Posting Payment...",
      confirmedReceipt: "Receipt Confirmed",
      confirmedPayment: "Payment Confirmed",
      printRasidBtn: "Print / Save PDF Rasid",
      viewRegisterBtn: "View Payments Register",
      openKhataBtn: "Open Party Khata",
      viewCashbookBtn: "View Cashbook",
      recordAnotherBtn: "Record Another Payment",
      allocateTitle: "Allocate On-Account Receipt",
      allocateBtn: "Allocate",
      confirmAllocBtn: "Confirm Allocation",
      reverseBtn: "Reverse",
      reverseTitle: "Reverse Posted Entry",
      reverseDesc:
        "Owner-only action. Original entry is preserved in audit history and a linked counter-entry will be posted immediately.",
      reverseReason: "Reason for Reversal *",
      postReversalBtn: "Post Linked Reversal",
      cancelBiltyBtn: "Cancel Bilty",
      cancelBiltyTitle: "Cancel",
      cancelBiltyDesc:
        "The bilty record stays in organization history marked Cancelled and is removed from customer dues. Blocked if delivered or if active payments are allocated.",
      cancelReason: "Cancellation Reason *",
      keepActiveBtn: "Keep Active",
      confirmCancelBtn: "Confirm Cancellation",
    },
    cashbookForm: {
      actualCountLabel: "Actual Cash Counted in Drawer (PKR) *",
      actualCountPlaceholder: "Count notes & coins in drawer",
      differenceLabel: "Difference (Actual − Expected)",
      enterCountHint: "Enter count to see variance",
      exactMatch: "Rs 0 (Exact Match)",
      shortage: "Shortage",
      excess: "Excess",
      notesLabel: "Closing Notes (explain any difference)",
      notesPlaceholder: "e.g. Drawer counted with Haji sahib",
      closeBtn: "Close Cashbook for",
      closingBtn: "Closing Cashbook...",
    },
    directoriesForm: {
      registerTruckTitle: "Register a Gaari",
      editTruckTitle: "Edit Saved Gaari",
      truckDesc: "Saved gaaris auto-fill driver, arrangement, and truck owner (Malik) when dispatching.",
      regNoLabel: "Gaari Number *",
      defaultArrangement: "Default Arrangement",
      vehicleType: "Vehicle Type (optional)",
      truckOwner: "Truck Owner (Malik)",
      ownedByOrg: "None / Owned by Organization",
      defaultDriverName: "Default Driver Name",
      defaultDriverPhone: "Default Driver Phone",
      saveTruckBtn: "Save Gaari",
      updateTruckBtn: "Update Gaari",
      cancelEdit: "Cancel Edit",
      savedTrucksTitle: "Saved Gaaris",
      searchTrucks: "Search gaari #, driver, or Malik...",
      addPartyTitle: "Add New Party",
      editPartyTitle: "Edit Party Details",
      partyDesc:
        "Keep sender, receiver, account customer, truck owner (Malik), and driver contacts up to date.",
      partyName: "Party Name *",
      partyType: "Party Type",
      phoneWhatsApp: "Phone / WhatsApp",
      addressShop: "Address / Adda / Shop (optional)",
      addPartyBtn: "Add Party",
      updatePartyBtn: "Update Party",
      partiesListTitle: "Parties Directory",
      searchParties: "Search name, city, or phone...",
      allTypes: "All Types",
      khataBtn: "Khata",
      editBtn: "Edit",
    },
    settingsForm: {
      exportTitle: "Full Organization Ledger Export",
      exportDesc:
        "Owner-only CSV export containing all bilties, trips, payments, and linked reversals with exact integer paisa and PKR values.",
      exportBtn: "Export Full Ledger (CSV)",
      ownerOnly: "Owner Only",
      staffTitle: "Organization Staff (Owners & Clerks)",
      staffDesc:
        "Clerks can book goods, dispatch trucks, confirm deliveries, and post ordinary payments. Only Owners can manage staff, reverse posted entries, and export the full ledger.",
      makeClerk: "Make Clerk",
      makeOwner: "Make Owner",
      disable: "Disable",
      enable: "Enable",
      inviteTitle: "Invite New Staff Member",
      fullName: "Full Name *",
      phone: "Phone Number *",
      email: "Email (optional)",
      role: "Role",
      roleClerk: "Clerk (Munshi)",
      roleOwner: "Owner",
      generateInviteBtn: "Generate Staff Invite Code",
      pendingInvitesTitle:
        "Pending Invitations (share invite code with staff to join via /onboarding)",
      copyCode: "Copy Code",
      copied: "Copied",
      profileTitle: "Organization Profile & Local Document Labels",
      profileDesc:
        "Adjust wording and Bilty print labels easily for your transport operations.",
      orgName: "Organization Name",
      addaLocation: "Primary Adda / HQ Location",
      orgPhone: "Organization Phone (shown on Bilty print)",
      biltyPrefix: "Bilty Prefix (e.g. BLT, SST)",
      orgAddress: "Organization Address (shown on Bilty print)",
      customLabelsTitle: "Custom Document & Print Labels",
      saveSettingsBtn: "Save Organization Settings",
    },
    onboardingForm: {
      newOrgTitle: "New Transport Organization",
      newOrgDesc: "You will be registered as the Owner and can invite Munshi / Clerk staff next.",
      orgNameLabel: "Organization / Transport Company Name *",
      ownerNameLabel: "Owner Full Name *",
      contactPhone: "Contact Phone",
      hqLocation: "Primary Adda / HQ Location",
      biltyPrefix: "Bilty Number Prefix",
      openingCash: "Opening Cash in Drawer (PKR)",
      createOrgBtn: "Create Organization & Open Munshi Desk",
      creatingOrgBtn: "Creating Organization...",
      acceptInviteTitle: "Accept Staff Invitation",
      acceptInviteDesc:
        "Paste the invite code generated by your organization Owner to join as staff.",
      inviteCodeLabel: "Invitation Code (UUID) *",
      displayNameLabel: "Your Display Name *",
      joinOrgBtn: "Join Organization",
      joiningOrgBtn: "Joining Organization...",
      signupRegisterTitle: "Register",
      signupRegisterDesc: "Use your own email so every bilty & payment is audited to you.",
      passwordMinLabel: "Password (min 8 characters)",
      creatingAccountBtn: "Creating account...",
    },
  },
  ur: {
    common: {
      cancel: "منسوخ",
      saving: "محفوظ ہو رہا ہے...",
      retrySave: "دوبارہ محفوظ کریں",
      optional: "اختیاری",
      notes: "تفصیل / نوٹ",
      dateKarachi: "تاریخ (کراچی)",
      amountPkr: "رقم (روپے)",
      phone: "فون نمبر",
      city: "شہر",
      address: "پتہ",
      noMatches: "کوئی پارٹی نہیں ملی۔ اوپر «+ پارٹی شامل کریں» استعمال کریں۔",
      fill: "پورا بھریں",
      fullDue: "مکمل بقایا",
    },
    quickParty: {
      trigger: "+ نئی پارٹی شامل کریں",
      title: "فوری نئی پارٹی شامل کریں",
      desc: "اسی صفحے پر رہتے ہوئے بھیجنے والا، وصول کنندہ، گاہک، مالکِ گاڑی یا ڈرائیور شامل کریں۔",
      nameLabel: "پارٹی کا نام *",
      namePlaceholder: "مثلاً الفلاح ٹریڈنگ کمپنی",
      typeLabel: "قسم",
      typeCustomer: "گاہک / پارٹی",
      typeTruckOwner: "مالکِ گاڑی (ٹرک اونر)",
      typeDriver: "ڈرائیور",
      typeBoth: "گاہک اور مالکِ گاڑی دونوں",
      cityPlaceholder: "مثلاً کراچی، ملتان، لاہور",
      saveBtn: "پارٹی محفوظ کریں",
    },
    biltyForm: {
      step1Title: "1. پارٹیاں (بھیجنے والا، وصول کنندہ اور کرایہ ادا کنندہ)",
      step1Desc: "نام لکھ کر فوری پارٹی تلاش کریں یا نئی پارٹی شامل کریں۔",
      addPartyBtn: "+ نئی پارٹی",
      addSenderBtn: "+ بھیجنے والا",
      addReceiverBtn: "+ وصول کنندہ",
      addPayerBtn: "+ ادا کنندہ",
      senderLabel: "بھیجنے والا",
      receiverLabel: "وصول کرنے والا",
      senderPlaceholder: "بھیجنے والے کا نام، شہر یا فون لکھیں...",
      receiverPlaceholder: "وصول کنندہ کا نام، شہر یا فون لکھیں...",
      senderPhone: "بھیجنے والے کا فون (اختیاری)",
      receiverPhone: "وصول کنندہ کا فون (اختیاری)",
      whoPays: "کرایہ کون ادا کرے گا؟ *",
      payerSender: "بھیجنے والا ادا کرے گا",
      payerReceiver: "وصول کنندہ ادا کرے گا (ٹو-پے)",
      payerOther: "کوئی اور کھاتہ دار پارٹی",
      otherPayerLabel: "کرایہ ادا کنندہ پارٹی",
      otherPayerPlaceholder: "کھاتہ دار پارٹی کا نام لکھیں...",
      step2Title: "2. روٹ، مال کی تفصیل اور کرایہ",
      bookingDate: "بکنگ کی تاریخ (کراچی) *",
      origin: "روانگی شہر *",
      destination: "منزل شہر *",
      destinationPlaceholder: "مثلاً ملتان، لاہور، کوئٹہ",
      goodsDesc: "مال کی تفصیل",
      goodsPlaceholder: "مثلاً 120 بوریاں کھاد / کپڑے کے کارٹن / آٹو پارٹس",
      packages: "نگ / عدد",
      weightKg: "وزن کلوگرام میں (اختیاری)",
      agreedFreight: "طے شدہ کرایہ (روپے) *",
      notesLabel: "خاص ہدایات / نوٹ (اختیاری)",
      notesPlaceholder: "مثلاً غلہ منڈی گیٹ 2 پر اتارنا ہے",
      submitBtn: "محفوظ کریں اور بلٹی جاری کریں",
      submittingBtn: "بلٹی محفوظ اور جاری ہو رہی ہے...",
      issuedPrefix: "بلٹی جاری ہو گئی",
      printBtn: "بلٹی پرنٹ / پی ڈی ایف",
      recordPayBtn: "وصولی درج کریں",
      viewDetailsBtn: "بلٹی کی تفصیل",
      bookAnotherBtn: "مزید بلٹی بنائیں",
    },
    tripForm: {
      step1Title: "1. گاڑی کی نوعیت اور گاڑی نمبر",
      step1Desc: "منتخب کریں کہ یہ ٹرپ اپنی گاڑی، کرایہ کی گاڑی، یا صرف کمیشن پر ہے۔",
      savedTruckLabel: "محفوظ گاڑی منتخب کریں (خودکار اندراج)",
      savedTruckManual: "-- خود لکھیں یا محفوظ گاڑی چنیں --",
      hiredTitle: "کرایہ کی گاڑی",
      hiredDesc: "باہر کے مالک سے کرایہ طے کریں؛ ادا شدہ اور بقایا الگ رکھیں",
      ownedTitle: "اپنی گاڑی",
      ownedDesc: "کمپنی کی گاڑی؛ ڈرائیور ایڈوانس اور راستے کے اخراجات درج کریں",
      commTitle: "صرف کمیشن",
      commDesc: "گاہک مالکِ گاڑی کو براہِ راست ادائیگی کرے گا؛ صرف کمیشن کھاتے میں آئے گا",
      dispatchDate: "روانگی کی تاریخ (کراچی) *",
      truckNo: "گاڑی نمبر *",
      driverName: "ڈرائیور کا نام *",
      driverPhone: "ڈرائیور کا فون",
      routeOrigin: "روانگی شہر *",
      routeDestination: "منزل / روٹ *",
      truckOwnerLabel: "مالکِ گاڑی *",
      addMalikBtn: "+ مالکِ گاڑی شامل کریں",
      truckOwnerPlaceholder: "مالکِ گاڑی کا نام لکھیں...",
      agreedHire: "طے شدہ گاڑی کرایہ (روپے) *",
      driverPartyLabel: "ڈرائیور پارٹی اکاؤنٹ (اختیاری)",
      driverPartyNone: "کوئی نہیں / ٹرپ پر ٹریک کریں",
      ownedHelper:
        "روانگی کے بعد ٹرپ کھول کر ڈرائیور کو نقد ایڈوانس دیں، ڈیزل/ٹول اخراجات درج کریں اور بچا ہوا کیش واپس جمع کریں۔",
      commAmount: "تنظیم کا کمیشن (روپے) *",
      commPayer: "کمیشن کون دے گا؟",
      commPayerPlaceholder: "کمیشن دینے والی پارٹی لکھیں...",
      commRule:
        "صرف کمیشن اصول: گاہک کرایہ براہِ راست مالکِ گاڑی کو دے گا۔ منسلک بلٹیوں کا کرایہ پارٹی کھاتے میں نہیں آئے گا، صرف طے شدہ کمیشن شامل ہوگا۔",
      dispatchNotes: "روانگی نوٹ (اختیاری)",
      step2Title: "2. اس گاڑی میں بلٹیاں شامل کریں",
      step2Desc: "صرف غیر روانہ بلٹیاں دکھائی جا رہی ہیں — ایک بلٹی بیک وقت دو گاڑیوں میں نہیں لگ سکتی۔",
      noUnassigned: "روانگی کے لیے کوئی بلٹی دستیاب نہیں۔",
      createFirstBilty: "پہلے نئی بلٹی بنائیں",
      stopNo: "اسٹاپ #",
      stopCity: "شہر",
      submitBtn: "گاڑی روانہ کریں",
      submittingBtn: "گاڑی روانہ ہو رہی ہے...",
      retryBtn: "دوبارہ کوشش کریں",
    },
    deliveryForm: {
      title: "ڈلیوری کی تصدیق برائے",
      confirmedMsg: "ڈلیوری درج ہو گئی۔ اس گاڑی کی باقی بلٹیاں بدستور راستے میں ہیں۔",
      receivedBy: "مال وصول کرنے والے کا نام *",
      receivedByPlaceholder: "وصول کنندہ شخص کا نام",
      deliveredAt: "ڈلیوری کا وقت (کراچی) *",
      photoLabel: "دستخط شدہ رسید کی تصویر / پی ڈی ایف (اختیاری، نجی)",
      notesLabel: "ڈلیوری نوٹ (اختیاری)",
      notesPlaceholder: "مثلاً تمام 120 بوریاں صحیح سلامت موصول ہوئیں",
      submitBtn: "ڈلیور شدہ درج کریں",
      submittingBtn: "ڈلیوری محفوظ ہو رہی ہے...",
    },
    tripExpenseForm: {
      title: "اپنی گاڑی کا ٹرپ خرچ درج کریں",
      helper:
        "«ڈرائیور ایڈوانس سے» منتخب کرنے پر ڈرائیور کا بقایا ایڈوانس کم ہوگا اور دراز سے دوبارہ کیش نہیں کٹے گا۔",
      date: "تاریخ",
      category: "مد",
      catDiesel: "ڈیزل / فیول",
      catToll: "ٹول ٹیکس / موٹروے",
      catBhatta: "ڈرائیور بھتہ / کھانا",
      catRepair: "مرمت / ٹائر",
      catLoading: "لوڈنگ / ان لوڈنگ",
      catChallan: "چالان / بیریئر",
      catOther: "دیگر",
      description: "تفصیل / رسید نمبر *",
      descPlaceholder: "مثلاً پی ایس او مورو 45 لیٹر ڈیزل پرچی #442",
      fundedFrom: "ادائیگی کا ذریعہ",
      fromAdvance: "ڈرائیور ایڈوانس سے (ایڈوانس تصفیہ)",
      fromOrgDirect: "تنظیم کی جانب سے براہِ راست ادا شدہ",
      payMethod: "ادائیگی کا طریقہ",
      addBtn: "ٹرپ خرچ شامل کریں",
    },
    paymentForm: {
      detailsTitle: "وصولی / ادائیگی کی تفصیل",
      detailsDesc:
        "نقد (کیش) آج رات کے دراز میں شامل ہوتا ہے۔ بینک ٹرانسفر، چیک اور ایزی پیسہ کھاتے کو اپ ڈیٹ کرتے ہیں اور دراز سے الگ رہتے ہیں۔",
      purposeLabel: "مد / مقصد *",
      purposeCustomerFreight: "پارٹی سے کرایہ وصولی",
      purposeTruckHire: "مالکِ گاڑی کو کرایہ ادائیگی",
      purposeCommission: "کمیشن وصولی (کمیشن ٹرپ)",
      purposeDriverAdvance: "ڈرائیور کو نقد ایڈوانس (اپنی گاڑی)",
      purposeDriverReturn: "ڈرائیور سے بچا ہوا ایڈوانس کیش واپسی",
      purposeTripExpenseDirect: "ٹرپ کا براہِ راست خرچ (تنظیم)",
      purposeOrgExpense: "اڈہ / تنظیم کا عام خرچ",
      purposeOther: "دیگر نقد / بینک اندراج",
      flowLabel: "رقوم کی سمت *",
      flowReceipt: "آمد (تنظیم کو وصول)",
      flowPayout: "ادائیگی (تنظیم سے خرچ)",
      methodLabel: "طریقہ ادائیگی *",
      methodCash: "نقد / کیش (دراز)",
      methodBank: "بینک ٹرانسفر (دراز سے الگ)",
      methodCheque: "چیک (دراز سے الگ)",
      methodDigital: "جاز کیش / ایزی پیسہ (دراز سے الگ)",
      partyLabel: "پارٹی / گاہک",
      malikLabel: "مالکِ گاڑی *",
      driverLinkLabel: "ڈرائیور (اختیاری لنک)",
      partyPlaceholder: "پارٹی یا مالکِ گاڑی کا نام لکھیں...",
      tripLabel: "متعلقہ ٹرپ / گاڑی (کرایہ، ایڈوانس یا کمیشن کے لیے)",
      tripNone: "کوئی ٹرپ منتخب نہیں",
      refNo: "بینک / چیک / پرچی ریفرنس نمبر (اختیاری)",
      allocTitle: "بلٹیوں پر رقم تقسیم کریں (اختیاری — یا آن اکاؤنٹ رکھیں)",
      allocDesc:
        "یہ رسید ایک یا زیادہ بقایا بلٹیوں پر لگائیں یا بقیہ رقم آن اکاؤنٹ رکھ کر بعد میں لگائیں۔",
      autoFillBtn: "پرانی بلٹیوں پر خودکار بھریں",
      noOpenBilties:
        "اس پارٹی کی کوئی بقایا بلٹی نہیں۔ پوری رقم آن اکاؤنٹ محفوظ ہوگی اور بعد میں لگائی جا سکے گی۔",
      allocatedLabel: "بلٹیوں پر لگی رقم",
      unallocatedLabel: "آن اکاؤنٹ (غیر مختص)",
      exceedsWarning: "تقسیم شدہ رقم کل ادائیگی سے زیادہ ہے!",
      submitBtn: "محفوظ اور پوسٹ کریں",
      submittingBtn: "ادائیگی محفوظ ہو رہی ہے...",
      confirmedReceipt: "رسید پوسٹ ہو گئی",
      confirmedPayment: "ادائیگی پوسٹ ہو گئی",
      printRasidBtn: "رسید پرنٹ / پی ڈی ایف",
      viewRegisterBtn: "وصولی و ادائیگی رجسٹر",
      openKhataBtn: "پارٹی کھاتہ کھولیں",
      viewCashbookBtn: "کیش بک دیکھیں",
      recordAnotherBtn: "مزید ادائیگی درج کریں",
      allocateTitle: "آن اکاؤنٹ رسید بلٹیوں پر لگائیں",
      allocateBtn: "تقسیم کریں",
      confirmAllocBtn: "تقسیم کی تصدیق کریں",
      reverseBtn: "ریورس",
      reverseTitle: "پوسٹ شدہ اندراج ریورس کریں",
      reverseDesc:
        "صرف مالک کا اختیار۔ اصل اندراج آڈٹ ہسٹری میں محفوظ رہے گا اور اس کے مقابل ریورسل اندراج شامل ہو جائے گا۔",
      reverseReason: "ریورسل کی وجہ *",
      postReversalBtn: "ریورسل پوسٹ کریں",
      cancelBiltyBtn: "بلٹی منسوخ کریں",
      cancelBiltyTitle: "منسوخ کریں",
      cancelBiltyDesc:
        "بلٹی ریکارڈ ہسٹری میں منسوخ نشان کے ساتھ محفوظ رہے گا اور پارٹی بقایا سے ہٹ جائے گا۔ ڈلیور شدہ یا ادا شدہ بلٹی منسوخ نہیں ہو سکتی۔",
      cancelReason: "منسوخی کی وجہ *",
      keepActiveBtn: "فعال رکھیں",
      confirmCancelBtn: "منسوخی کی تصدیق کریں",
    },
    cashbookForm: {
      actualCountLabel: "دراز میں گنا ہوا اصل کیش (روپے) *",
      actualCountPlaceholder: "دراز کے نوٹ اور سکے گن کر لکھیں",
      differenceLabel: "فرق (اصل کیش − متوقع کیش)",
      enterCountHint: "فرق دیکھنے کے لیے گنتی درج کریں",
      exactMatch: "Rs 0 (بالکل برابر)",
      shortage: "کمی",
      excess: "زیادتی",
      notesLabel: "کلوزنگ نوٹ (کسی فرق کی وضاحت)",
      notesPlaceholder: "مثلاً حاجی صاحب کے ساتھ دراز گنا گیا",
      closeBtn: "کیش بک بند کریں برائے",
      closingBtn: "کیش بک بند ہو رہی ہے...",
    },
    directoriesForm: {
      registerTruckTitle: "نئی گاڑی رجسٹر کریں",
      editTruckTitle: "گاڑی کی تفصیل میں ترمیم",
      truckDesc: "محفوظ گاڑیاں روانگی کے وقت ڈرائیور، نوعیت اور مالکِ گاڑی خودکار بھر دیتی ہیں۔",
      regNoLabel: "گاڑی نمبر *",
      defaultArrangement: "بنیادی نوعیت",
      vehicleType: "گاڑی کی قسم (اختیاری)",
      truckOwner: "مالکِ گاڑی",
      ownedByOrg: "کوئی نہیں / تنظیم کی اپنی گاڑی",
      defaultDriverName: "ڈرائیور کا نام",
      defaultDriverPhone: "ڈرائیور کا فون",
      saveTruckBtn: "گاڑی محفوظ کریں",
      updateTruckBtn: "گاڑی اپ ڈیٹ کریں",
      cancelEdit: "ترمیم منسوخ",
      savedTrucksTitle: "محفوظ گاڑیاں",
      searchTrucks: "گاڑی نمبر، ڈرائیور یا مالک تلاش کریں...",
      addPartyTitle: "نئی پارٹی شامل کریں",
      editPartyTitle: "پارٹی کی تفصیل میں ترمیم",
      partyDesc: "بھیجنے والے، وصول کنندہ، گاہک، مالکِ گاڑی اور ڈرائیور کے رابطے محفوظ رکھیں۔",
      partyName: "پارٹی کا نام *",
      partyType: "پارٹی کی قسم",
      phoneWhatsApp: "فون / واٹس ایپ",
      addressShop: "پتہ / اڈہ / دکان (اختیاری)",
      addPartyBtn: "پارٹی شامل کریں",
      updatePartyBtn: "پارٹی اپ ڈیٹ کریں",
      partiesListTitle: "پارٹیوں کی فہرست",
      searchParties: "نام، شہر یا فون تلاش کریں...",
      allTypes: "تمام اقسام",
      khataBtn: "کھاتہ",
      editBtn: "ترمیم",
    },
    settingsForm: {
      exportTitle: "مکمل تنظیم لیجر ایکسپورٹ",
      exportDesc:
        "صرف مالک کے لیے CSV فائل جس میں تمام بلٹیاں، ٹرپس، ادائیگیاں اور ریورسل ریکارڈ شامل ہیں۔",
      exportBtn: "مکمل لیجر ڈاؤن لوڈ کریں (CSV)",
      ownerOnly: "صرف مالک",
      staffTitle: "تنظیم کا عملہ (مالکان اور منشی)",
      staffDesc:
        "منشی بلٹی بکنگ، روانگی، ڈلیوری اور عام ادائیگیاں درج کر سکتے ہیں۔ عملہ سنبھالنا، ریورسل اور لیجر ایکسپورٹ صرف مالک کے اختیار میں ہے۔",
      makeClerk: "منشی بنائیں",
      makeOwner: "مالک بنائیں",
      disable: "بند کریں",
      enable: "فعال کریں",
      inviteTitle: "نئے عملے کو مدعو کریں",
      fullName: "پورا نام *",
      phone: "فون نمبر *",
      email: "ای میل (اختیاری)",
      role: "عہدہ",
      roleClerk: "منشی / کلرک",
      roleOwner: "مالک",
      generateInviteBtn: "دعوت نامہ کوڈ بنائیں",
      pendingInvitesTitle: "زیرِ التوا دعوت نامے (عملے کو کوڈ دیں تاکہ /onboarding سے شامل ہوں)",
      copyCode: "کوڈ کاپی کریں",
      copied: "کاپی ہو گیا",
      profileTitle: "تنظیم کی تفصیل اور پرنٹ لیبلز",
      profileDesc: "ٹرانسپورٹرز کی رائے کے مطابق بلٹی اور پرنٹ الفاظ آسانی سے تبدیل کریں۔",
      orgName: "تنظیم کا نام",
      addaLocation: "مرکزی اڈہ / مقام",
      orgPhone: "تنظیم کا فون (بلٹی پر پرنٹ ہوگا)",
      biltyPrefix: "بلٹی پریفکس (مثلاً BLT, SST)",
      orgAddress: "تنظیم کا پتہ (بلٹی پر پرنٹ ہوگا)",
      customLabelsTitle: "کسٹم دستاویز اور پرنٹ لیبلز",
      saveSettingsBtn: "ترتیبات محفوظ کریں",
    },
    onboardingForm: {
      newOrgTitle: "نئی ٹرانسپورٹ تنظیم",
      newOrgDesc: "آپ مالک کے طور پر رجسٹر ہوں گے اور آگے منشی / عملہ مدعو کر سکیں گے۔",
      orgNameLabel: "تنظیم / ٹرانسپورٹ کمپنی کا نام *",
      ownerNameLabel: "مالک کا پورا نام *",
      contactPhone: "رابطہ فون",
      hqLocation: "مرکزی اڈہ / مقام",
      biltyPrefix: "بلٹی نمبر پریفکس",
      openingCash: "دراز میں ابتدائی کیش (روپے)",
      createOrgBtn: "تنظیم بنائیں اور منشی ڈیسک کھولیں",
      creatingOrgBtn: "تنظیم بن رہی ہے...",
      acceptInviteTitle: "عملہ دعوت نامہ قبول کریں",
      acceptInviteDesc:
        "تنظیم میں شامل ہونے کے لیے مالک کا دیا ہوا دعوت نامہ کوڈ درج کریں۔",
      inviteCodeLabel: "دعوت نامہ کوڈ (UUID) *",
      displayNameLabel: "آپ کا نام *",
      joinOrgBtn: "تنظیم میں شامل ہوں",
      joiningOrgBtn: "شامل ہو رہے ہیں...",
      signupRegisterTitle: "رجسٹریشن",
      signupRegisterDesc: "اپنی ذاتی ای میل استعمال کریں تاکہ ہر بلٹی اور ادائیگی کا ریکارڈ محفوظ رہے۔",
      passwordMinLabel: "پاس ورڈ (کم از کم 8 حروف)",
      creatingAccountBtn: "اکاؤنٹ بن رہا ہے...",
    },
  },
};

export function getFormDictionary(locale: Locale): FormDictionary {
  return FORM_TRANSLATIONS[locale] ?? FORM_TRANSLATIONS.en;
}
