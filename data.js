// Demo Data for BOM Editor - Bike Assembly

// Available UOM values
const UOM_VALUES = ["EACH", "FT", "IN", "M", "CM", "MM", "L", "GAL", "LB", "KG", "OZ"];

// UOMs that require integer quantities
const INTEGER_UOMS = ["EACH", "PCS", "UNIT"];

// Initial BOM Items (partially finished bike assembly)
const initialBomItems = [
  {
    id: "bom-1",
    descriptor: "BIKE-001 - Mountain Bike Frame",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE001",
    dmsId: "20001",
    quantity: 1,
    uom: "EACH",
    partCost: 250.00,
    factoryCost: 200.00,
    classification: "Frame Component - Frame",
    parentId: null,
    level: 0,
    hasChanged: false
  },
  {
    id: "bom-2",
    descriptor: "BIKE-010 - Handlebar Set",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE010",
    dmsId: "20010",
    quantity: 1,
    uom: "EACH",
    partCost: 45.00,
    factoryCost: 35.00,
    classification: "Frame Component - Handlebar",
    parentId: "bom-1",
    level: 1,
    hasChanged: false
  },
  {
    id: "bom-3",
    descriptor: "BIKE-020 - Front Wheel Assembly",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE020",
    dmsId: "20020",
    quantity: 1,
    uom: "EACH",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Wheel Component - Front Wheel",
    parentId: "bom-1",
    level: 1,
    hasChanged: false
  },
  {
    id: "bom-4",
    descriptor: "BIKE-030 - Chain (10-speed)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE030",
    dmsId: "20030",
    quantity: 1,
    uom: "EACH",
    partCost: 25.00,
    factoryCost: 20.00,
    classification: "Gear Train Component - Chain",
    parentId: "bom-1",
    level: 1,
    hasChanged: false
  },
  {
    id: "bom-5",
    descriptor: "BIKE-033 - Crankset",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE033",
    dmsId: "20033",
    quantity: 1,
    uom: "EACH",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Gear Train Component - Crankset",
    parentId: "bom-1",
    level: 1,
    hasChanged: false
  }
];

// Search Result Items (2-3 items per classification)
const searchItems = [
  // Frame Component - Frame (3 items)
  {
    id: "search-1",
    descriptor: "BIKE-001 - Mountain Bike Frame",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE001",
    dmsId: "20001",
    partCost: 250.00,
    factoryCost: 200.00,
    classification: "Frame Component - Frame",
    uom: "EACH"
  },
  {
    id: "search-2",
    descriptor: "BIKE-002 - Road Bike Frame",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE002",
    dmsId: "20002",
    partCost: 300.00,
    factoryCost: 240.00,
    classification: "Frame Component - Frame",
    uom: "EACH"
  },
  {
    id: "search-3",
    descriptor: "BIKE-003 - Hybrid Bike Frame",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE003",
    dmsId: "20003",
    partCost: 275.00,
    factoryCost: 220.00,
    classification: "Frame Component - Frame",
    uom: "EACH"
  },
  // Frame Component - Handlebar (3 items)
  {
    id: "search-4",
    descriptor: "BIKE-010 - Handlebar Set",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE010",
    dmsId: "20010",
    partCost: 45.00,
    factoryCost: 35.00,
    classification: "Frame Component - Handlebar",
    uom: "EACH"
  },
  {
    id: "search-5",
    descriptor: "BIKE-011 - Drop Handlebar",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE011",
    dmsId: "20011",
    partCost: 55.00,
    factoryCost: 44.00,
    classification: "Frame Component - Handlebar",
    uom: "EACH"
  },
  {
    id: "search-6",
    descriptor: "BIKE-012 - Flat Handlebar",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE012",
    dmsId: "20012",
    partCost: 40.00,
    factoryCost: 32.00,
    classification: "Frame Component - Handlebar",
    uom: "EACH"
  },
  // Frame Component - Seat Post (2 items)
  {
    id: "search-7",
    descriptor: "BIKE-020 - Seat Post",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE020",
    dmsId: "20020",
    partCost: 30.00,
    factoryCost: 24.00,
    classification: "Frame Component - Seat Post",
    uom: "EACH"
  },
  {
    id: "search-8",
    descriptor: "BIKE-021 - Suspension Seat Post",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE021",
    dmsId: "20021",
    partCost: 85.00,
    factoryCost: 68.00,
    classification: "Frame Component - Seat Post",
    uom: "EACH"
  },
  // Frame Component - Fork (3 items)
  {
    id: "search-9",
    descriptor: "BIKE-040 - Fork Assembly",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE040",
    dmsId: "20040",
    partCost: 180.00,
    factoryCost: 144.00,
    classification: "Frame Component - Fork",
    uom: "EACH"
  },
  {
    id: "search-10",
    descriptor: "BIKE-041 - Suspension Fork",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE041",
    dmsId: "20041",
    partCost: 250.00,
    factoryCost: 200.00,
    classification: "Frame Component - Fork",
    uom: "EACH"
  },
  {
    id: "search-11",
    descriptor: "BIKE-042 - Rigid Fork",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE042",
    dmsId: "20042",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Frame Component - Fork",
    uom: "EACH"
  },
  // Frame Component - Stem (2 items)
  {
    id: "search-12",
    descriptor: "BIKE-041 - Stem",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE041",
    dmsId: "20041",
    partCost: 35.00,
    factoryCost: 28.00,
    classification: "Frame Component - Stem",
    uom: "EACH"
  },
  {
    id: "search-13",
    descriptor: "BIKE-042 - Adjustable Stem",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE042",
    dmsId: "20042",
    partCost: 50.00,
    factoryCost: 40.00,
    classification: "Frame Component - Stem",
    uom: "EACH"
  },
  // Wheel Component - Front Wheel (3 items)
  {
    id: "search-14",
    descriptor: "BIKE-020 - Front Wheel Assembly",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE020",
    dmsId: "20020",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Wheel Component - Front Wheel",
    uom: "EACH"
  },
  {
    id: "search-15",
    descriptor: "BIKE-021 - Front Wheel (Carbon)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE021",
    dmsId: "20021",
    partCost: 200.00,
    factoryCost: 160.00,
    classification: "Wheel Component - Front Wheel",
    uom: "EACH"
  },
  {
    id: "search-16",
    descriptor: "BIKE-022 - Front Wheel (Alloy)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE022",
    dmsId: "20022",
    partCost: 100.00,
    factoryCost: 80.00,
    classification: "Wheel Component - Front Wheel",
    uom: "EACH"
  },
  // Wheel Component - Rear Wheel (3 items)
  {
    id: "search-17",
    descriptor: "BIKE-023 - Rear Wheel Assembly",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE023",
    dmsId: "20023",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Wheel Component - Rear Wheel",
    uom: "EACH"
  },
  {
    id: "search-18",
    descriptor: "BIKE-024 - Rear Wheel (Carbon)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE024",
    dmsId: "20024",
    partCost: 200.00,
    factoryCost: 160.00,
    classification: "Wheel Component - Rear Wheel",
    uom: "EACH"
  },
  {
    id: "search-19",
    descriptor: "BIKE-025 - Rear Wheel (Alloy)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE025",
    dmsId: "20025",
    partCost: 100.00,
    factoryCost: 80.00,
    classification: "Wheel Component - Rear Wheel",
    uom: "EACH"
  },
  // Wheel Component - Tire (2 items)
  {
    id: "search-20",
    descriptor: "BIKE-050 - Tire (700x25c)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE050",
    dmsId: "20050",
    partCost: 35.00,
    factoryCost: 28.00,
    classification: "Wheel Component - Tire",
    uom: "EACH"
  },
  {
    id: "search-21",
    descriptor: "BIKE-051 - Tire (700x28c)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE051",
    dmsId: "20051",
    partCost: 38.00,
    factoryCost: 30.00,
    classification: "Wheel Component - Tire",
    uom: "EACH"
  },
  // Wheel Component - Inner Tube (2 items)
  {
    id: "search-22",
    descriptor: "BIKE-025 - Inner Tube",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE025",
    dmsId: "20025",
    partCost: 8.00,
    factoryCost: 6.00,
    classification: "Wheel Component - Inner Tube",
    uom: "EACH"
  },
  {
    id: "search-23",
    descriptor: "BIKE-026 - Inner Tube (Puncture Resistant)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE026",
    dmsId: "20026",
    partCost: 12.00,
    factoryCost: 9.60,
    classification: "Wheel Component - Inner Tube",
    uom: "EACH"
  },
  // Gear Train Component - Chain (3 items)
  {
    id: "search-24",
    descriptor: "BIKE-030 - Chain (10-speed)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE030",
    dmsId: "20030",
    partCost: 25.00,
    factoryCost: 20.00,
    classification: "Gear Train Component - Chain",
    uom: "EACH"
  },
  {
    id: "search-25",
    descriptor: "BIKE-031 - Chain (11-speed)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE031",
    dmsId: "20031",
    partCost: 30.00,
    factoryCost: 24.00,
    classification: "Gear Train Component - Chain",
    uom: "EACH"
  },
  {
    id: "search-26",
    descriptor: "BIKE-032 - Chain (9-speed)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE032",
    dmsId: "20032",
    partCost: 22.00,
    factoryCost: 17.60,
    classification: "Gear Train Component - Chain",
    uom: "EACH"
  },
  // Gear Train Component - Crankset (3 items)
  {
    id: "search-27",
    descriptor: "BIKE-033 - Crankset",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE033",
    dmsId: "20033",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Gear Train Component - Crankset",
    uom: "EACH"
  },
  {
    id: "search-28",
    descriptor: "BIKE-034 - Crankset (Compact)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE034",
    dmsId: "20034",
    partCost: 140.00,
    factoryCost: 112.00,
    classification: "Gear Train Component - Crankset",
    uom: "EACH"
  },
  {
    id: "search-29",
    descriptor: "BIKE-035 - Crankset (Triple)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE035",
    dmsId: "20035",
    partCost: 160.00,
    factoryCost: 128.00,
    classification: "Gear Train Component - Crankset",
    uom: "EACH"
  },
  // Gear Train Component - Cassette (2 items)
  {
    id: "search-30",
    descriptor: "BIKE-034 - Cassette (10-speed)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE034",
    dmsId: "20034",
    partCost: 65.00,
    factoryCost: 52.00,
    classification: "Gear Train Component - Cassette",
    uom: "EACH"
  },
  {
    id: "search-31",
    descriptor: "BIKE-035 - Cassette (11-speed)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE035",
    dmsId: "20035",
    partCost: 75.00,
    factoryCost: 60.00,
    classification: "Gear Train Component - Cassette",
    uom: "EACH"
  },
  // Gear Train Component - Pedals (3 items)
  {
    id: "search-32",
    descriptor: "BIKE-035 - Pedal Set",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE035",
    dmsId: "20035",
    partCost: 40.00,
    factoryCost: 32.00,
    classification: "Gear Train Component - Pedals",
    uom: "EACH"
  },
  {
    id: "search-33",
    descriptor: "BIKE-036 - Clipless Pedals",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE036",
    dmsId: "20036",
    partCost: 85.00,
    factoryCost: 68.00,
    classification: "Gear Train Component - Pedals",
    uom: "EACH"
  },
  {
    id: "search-34",
    descriptor: "BIKE-037 - Platform Pedals",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE037",
    dmsId: "20037",
    partCost: 25.00,
    factoryCost: 20.00,
    classification: "Gear Train Component - Pedals",
    uom: "EACH"
  },
  // Gear Train Component - Front Derailleur (2 items)
  {
    id: "search-35",
    descriptor: "BIKE-031 - Front Derailleur",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE031",
    dmsId: "20031",
    partCost: 55.00,
    factoryCost: 44.00,
    classification: "Gear Train Component - Front Derailleur",
    uom: "EACH"
  },
  {
    id: "search-36",
    descriptor: "BIKE-032 - Front Derailleur (High-end)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE032",
    dmsId: "20032",
    partCost: 75.00,
    factoryCost: 60.00,
    classification: "Gear Train Component - Front Derailleur",
    uom: "EACH"
  },
  // Gear Train Component - Rear Derailleur (2 items)
  {
    id: "search-37",
    descriptor: "BIKE-032 - Rear Derailleur",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE032",
    dmsId: "20032",
    partCost: 75.00,
    factoryCost: 60.00,
    classification: "Gear Train Component - Rear Derailleur",
    uom: "EACH"
  },
  {
    id: "search-38",
    descriptor: "BIKE-033 - Rear Derailleur (High-end)",
    urn: "urn:adsk.plm:tenant.workspace.item:BIKE033",
    dmsId: "20033",
    partCost: 120.00,
    factoryCost: 96.00,
    classification: "Gear Train Component - Rear Derailleur",
    uom: "EACH"
  }
];

// Template BOM (complete bike assembly - all required items)
const templateBom = [
  {
    id: "template-1",
    classification: "Frame Component - Frame",
    required: true,
    descriptor: "Main Frame",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE001",
    dmsId: "T001",
    partCost: 250.00,
    factoryCost: 200.00,
    uom: "EACH"
  },
  {
    id: "template-2",
    classification: "Frame Component - Handlebar",
    required: true,
    descriptor: "Handlebar",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE002",
    dmsId: "T002",
    partCost: 45.00,
    factoryCost: 35.00,
    uom: "EACH"
  },
  {
    id: "template-3",
    classification: "Frame Component - Seat Post",
    required: true,
    descriptor: "Seat Post",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE003",
    dmsId: "T003",
    partCost: 30.00,
    factoryCost: 24.00,
    uom: "EACH"
  },
  {
    id: "template-4",
    classification: "Frame Component - Fork",
    required: true,
    descriptor: "Fork",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE004",
    dmsId: "T004",
    partCost: 180.00,
    factoryCost: 144.00,
    uom: "EACH"
  },
  {
    id: "template-5",
    classification: "Frame Component - Stem",
    required: true,
    descriptor: "Stem",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE005",
    dmsId: "T005",
    partCost: 35.00,
    factoryCost: 28.00,
    uom: "EACH"
  },
  {
    id: "template-6",
    classification: "Wheel Component - Front Wheel",
    required: true,
    descriptor: "Front Wheel",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE006",
    dmsId: "T006",
    partCost: 120.00,
    factoryCost: 96.00,
    uom: "EACH"
  },
  {
    id: "template-7",
    classification: "Wheel Component - Rear Wheel",
    required: true,
    descriptor: "Rear Wheel",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE007",
    dmsId: "T007",
    partCost: 120.00,
    factoryCost: 96.00,
    uom: "EACH"
  },
  {
    id: "template-8",
    classification: "Gear Train Component - Chain",
    required: true,
    descriptor: "Chain",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE008",
    dmsId: "T008",
    partCost: 25.00,
    factoryCost: 20.00,
    uom: "EACH"
  },
  {
    id: "template-9",
    classification: "Gear Train Component - Crankset",
    required: true,
    descriptor: "Crankset",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE009",
    dmsId: "T009",
    partCost: 120.00,
    factoryCost: 96.00,
    uom: "EACH"
  },
  {
    id: "template-10",
    classification: "Gear Train Component - Cassette",
    required: true,
    descriptor: "Cassette",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE010",
    dmsId: "T010",
    partCost: 65.00,
    factoryCost: 52.00,
    uom: "EACH"
  },
  {
    id: "template-11",
    classification: "Gear Train Component - Pedals",
    required: true,
    descriptor: "Pedals",
    urn: "urn:adsk.plm:tenant.workspace.item:TEMPLATE011",
    dmsId: "T011",
    partCost: 40.00,
    factoryCost: 32.00,
    uom: "EACH"
  }
];

// Strategy 1: Mark that data.js ran to completion (for load-order diagnostics)
window.__dataJsLoaded = true;
window.__dataJsLoadTime = typeof Date !== 'undefined' ? Date.now() : 0;
