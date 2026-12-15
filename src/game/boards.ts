import type { PropertyColor, Tile, TokenDefinition } from "./types";

export type BoardId = "classic" | "india-business" | "international" | "countries" | "indian-states";

export interface BoardPreset {
  id: BoardId;
  name: string;
  description: string;
  board: Tile[];
}

export const BOARD_SIZE = 40;

export const TOKENS: TokenDefinition[] = [
  { id: "car", name: "Roadster" },
  { id: "ship", name: "Steamer" },
  { id: "plane", name: "Biplane" },
  { id: "train", name: "Locomotive" },
  { id: "bike", name: "Bicycle" },
  { id: "rocket", name: "Rocket" },
  { id: "crown", name: "Crown" },
  { id: "anchor", name: "Anchor" },
];

export const PLAYER_COLORS = [
  "#e05d5d",
  "#4f9cf9",
  "#4ecb8d",
  "#e9b949",
  "#b07cf5",
  "#f28f5b",
];

export const GROUP_COLORS: Record<PropertyColor, string> = {
  brown: "#8a5a3b",
  lightblue: "#79c5e0",
  pink: "#d75d9c",
  orange: "#e99232",
  red: "#d54b4b",
  yellow: "#e5c537",
  green: "#2f9e5f",
  darkblue: "#2c4c9c",
  railroad: "#374151",
  utility: "#64748b",
};

export const GROUP_NAMES: Record<PropertyColor, string> = {
  brown: "Food & Coffee",
  lightblue: "Tech & Air",
  pink: "Lifestyle",
  orange: "Eats",
  red: "Entertainment",
  yellow: "Retail",
  green: "Markets",
  darkblue: "Prime Real Estate",
  railroad: "Logistics",
  utility: "Utilities",
};

const property = (
  index: number,
  name: string,
  shortName: string,
  color: PropertyColor,
  price: number,
  rent: number[],
  houseCost: number,
  logo?: string,
  category?: string,
): Tile => ({
  index,
  name,
  shortName,
  type: "property",
  color,
  price,
  rent,
  houseCost,
  logo,
  category: category ?? GROUP_NAMES[color],
});

function makeBoard(items: {
  brown: [string,string,string?,string?][];
  lightblue: [string,string,string?,string?][];
  pink: [string,string,string?,string?][];
  orange: [string,string,string?,string?][];
  red: [string,string,string?,string?][];
  yellow: [string,string,string?,string?][];
  green: [string,string,string?,string?][];
  darkblue: [string,string,string?,string?][];
  railroads: [string,string,string?,string?][];
  utilities: [string,string,string?,string?][];
  categories?: Partial<Record<PropertyColor,string>>;
}): Tile[] {
  const cat = (c: PropertyColor) => items.categories?.[c] ?? GROUP_NAMES[c];
  const p = (index:number, color:PropertyColor, price:number, rent:number[], houseCost:number, item:[string,string,string?,string?]) =>
    property(index, item[0], item[1], color, price, rent, houseCost, item[2], item[3] ?? cat(color));
  const rr = (index:number, item:[string,string,string?,string?]): Tile => ({ index, name:item[0], shortName:item[1], type:"railroad", color:"railroad", price:200, description:"Rent depends on how many transport hubs the owner holds.", logo:item[2], category:item[3] ?? cat("railroad") });
  const ut = (index:number, item:[string,string,string?,string?]): Tile => ({ index, name:item[0], shortName:item[1], type:"utility", color:"utility", price:150, description:"Rent is 4× the dice roll, or 10× if both utilities are owned.", logo:item[2], category:item[3] ?? cat("utility") });
  return [
    { index: 0, name: "GO", shortName: "GO", type: "go", description: "Collect $200 as you pass." },
    p(1, "brown", 60, [2,10,30,90,160,250], 50, items.brown[0]),
    { index: 2, name: "Community Chest", shortName: "Community Chest", type: "chest", description: "Draw a Community Chest card." },
    p(3, "brown", 60, [4,20,60,180,320,450], 50, items.brown[1]),
    { index: 4, name: "Income Tax", shortName: "Income Tax", type: "tax", taxAmount: 200, description: "Pay $200 income tax." },
    rr(5, items.railroads[0]),
    p(6, "lightblue", 100, [6,30,90,270,400,550], 50, items.lightblue[0]),
    { index: 7, name: "Chance", shortName: "Chance", type: "chance", description: "Draw a Chance card." },
    p(8, "lightblue", 100, [6,30,90,270,400,550], 50, items.lightblue[1]),
    p(9, "lightblue", 120, [8,40,100,300,450,600], 50, items.lightblue[2]),
    { index: 10, name: "Jail / Just Visiting", shortName: "Jail", type: "jail", description: "Just visiting — unless you were sent here." },
    p(11, "pink", 140, [10,50,150,450,625,750], 100, items.pink[0]),
    ut(12, items.utilities[0]),
    p(13, "pink", 140, [10,50,150,450,625,750], 100, items.pink[1]),
    p(14, "pink", 160, [12,60,180,500,700,900], 100, items.pink[2]),
    rr(15, items.railroads[1]),
    p(16, "orange", 180, [14,70,200,550,750,950], 100, items.orange[0]),
    { index: 17, name: "Community Chest", shortName: "Community Chest", type: "chest", description: "Draw a Community Chest card." },
    p(18, "orange", 180, [14,70,200,550,750,950], 100, items.orange[1]),
    p(19, "orange", 200, [16,80,220,600,800,1000], 100, items.orange[2]),
    { index: 20, name: "Free Parking", shortName: "Free Parking", type: "free-parking", description: "Rest here. With the house rule on, collect the fee pot." },
    p(21, "red", 220, [18,90,250,700,875,1050], 150, items.red[0]),
    { index: 22, name: "Chance", shortName: "Chance", type: "chance", description: "Draw a Chance card." },
    p(23, "red", 220, [18,90,250,700,875,1050], 150, items.red[1]),
    p(24, "red", 240, [20,100,300,750,925,1100], 150, items.red[2]),
    rr(25, items.railroads[2]),
    p(26, "yellow", 260, [22,110,330,800,975,1150], 150, items.yellow[0]),
    p(27, "yellow", 260, [22,110,330,800,975,1150], 150, items.yellow[1]),
    ut(28, items.utilities[1]),
    p(29, "yellow", 280, [24,120,360,850,1025,1200], 150, items.yellow[2]),
    { index: 30, name: "Go To Jail", shortName: "Go To Jail", type: "go-to-jail", description: "Go directly to jail. Do not pass GO." },
    p(31, "green", 300, [26,130,390,900,1100,1275], 200, items.green[0]),
    p(32, "green", 300, [26,130,390,900,1100,1275], 200, items.green[1]),
    { index: 33, name: "Community Chest", shortName: "Community Chest", type: "chest", description: "Draw a Community Chest card." },
    p(34, "green", 320, [28,150,450,1000,1200,1400], 200, items.green[2]),
    rr(35, items.railroads[3]),
    { index: 36, name: "Chance", shortName: "Chance", type: "chance", description: "Draw a Chance card." },
    p(37, "darkblue", 350, [35,175,500,1100,1300,1500], 200, items.darkblue[0]),
    { index: 38, name: "Luxury Tax", shortName: "Luxury Tax", type: "tax", taxAmount: 100, description: "Pay $100 luxury tax." },
    p(39, "darkblue", 400, [50,200,600,1400,1700,2000], 200, items.darkblue[1]),
  ];
}

export const CLASSIC_BOARD = makeBoard({
  categories: { brown:"Food & Coffee", lightblue:"Tech & Air", pink:"Lifestyle", orange:"Eats", red:"Entertainment", yellow:"Retail", green:"Markets", darkblue:"Prime Real Estate", railroad:"Logistics", utility:"Utilities" },
  brown: [["Corner Coffee","Coffee","/logos/coffee.svg"],["Daily Deli","Deli","/logos/deli.svg"]],
  lightblue: [["Skyline Airlines","Airlines","/logos/airline.svg"],["Metro Mobile","Mobile","/logos/mobile.svg"],["CloudNet","CloudNet","/logos/cloud.svg"]],
  pink: [["Bloom Beauty","Beauty","/logos/beauty.svg"],["Pulse Fitness","Fitness","/logos/fitness.svg"],["Nova Cinema","Cinema","/logos/cinema.svg"]],
  orange: [["Burger Hub","Burger","/logos/burger.svg"],["Pizza Pop","Pizza","/logos/pizza.svg"],["Taco Town","Taco","/logos/taco.svg"]],
  red: [["GameVerse","Games","/logos/games.svg"],["Toy Box","Toys","/logos/toys.svg"],["Tune Music","Music","/logos/music.svg"]],
  yellow: [["Book Nook","Books","/logos/books.svg"],["Style Studio","Style","/logos/style.svg"],["Sneaker Spot","Sneakers","/logos/sneakers.svg"]],
  green: [["Fresh Mart","Fresh Mart","/logos/market.svg"],["Home Haven","Home","/logos/home.svg"],["Green Grocer","Grocer","/logos/grocer.svg"]],
  darkblue: [["Blue Bank","Bank","/logos/bank.svg"],["Grand Hotel","Hotel","/logos/hotel.svg"]],
  railroads: [["Swift Shipping","Swift Ship","/logos/shipping.svg"],["Jet Cargo","Jet Cargo","/logos/cargo.svg"],["Rail Express","RailEx","/logos/rail.svg"],["Truck Line","TruckLine","/logos/truck.svg"]],
  utilities: [["Volt Electric","Volt","/logos/electric.svg"],["Aqua Water","Aqua","/logos/water.svg"]],
});

export const INDIA_BUSINESS_BOARD = makeBoard({
  categories: { brown:"Food & Beverages", lightblue:"Technology & IT", pink:"Telecommunications", orange:"Automobile", red:"Healthcare", yellow:"Fashion & Retail", green:"Construction & Infra", darkblue:"Energy & Petroleum", railroad:"E-commerce & Services", utility:"Banking & Power" },
  brown: [["Amul","Amul","/logos/boards/amul.svg"],["Parle Products","Parle","/logos/boards/parle.svg"]],
  lightblue: [["Tata Consultancy Services (TCS)","TCS","/logos/boards/tcs.svg"],["Infosys","Infosys","/logos/boards/infosys.svg"],["Wipro","Wipro","/logos/boards/wipro.svg"]],
  pink: [["Bharti Airtel","Airtel"],["Jio Platforms","Jio"],["Vodafone Idea","Vi","/logos/boards/vi.svg"]],
  orange: [["Tata Motors","Tata Motors","/logos/boards/tata-motors.svg"],["Mahindra & Mahindra","Mahindra"],["Maruti Suzuki","Maruti","/logos/boards/maruti-suzuki.svg"]],
  red: [["Sun Pharmaceutical","Sun Pharma"],["Dr. Reddy's Laboratories","Dr. Reddy's","/logos/boards/dr-reddys.svg"],["Cipla","Cipla","/logos/boards/cipla.svg"]],
  yellow: [["Reliance Retail","Reliance Retail","/logos/boards/reliance-retail.svg"],["Raymond","Raymond","/logos/boards/raymond.svg"],["Titan Company","Titan","/logos/boards/titan.svg"]],
  green: [["Larsen & Toubro","L&T"],["UltraTech Cement","UltraTech"],["Shree Cement","Shree Cement","/logos/boards/shree-cement.svg"]],
  darkblue: [["Reliance Industries","Reliance"],["Indian Oil Corporation","Indian Oil","/logos/boards/indian-oil.svg"]],
  railroads: [["Flipkart","Flipkart","/logos/boards/flipkart.svg"],["Zomato","Zomato","/logos/boards/zomato.svg"],["MakeMyTrip","MakeMyTrip","/logos/boards/makemytrip.svg"],["Britannia Industries","Britannia","/logos/boards/britannia.svg"]],
  utilities: [["ONGC","ONGC","/logos/boards/ongc.svg"],["State Bank of India","SBI","/logos/boards/sbi.svg"]],
});

export const INTERNATIONAL_BOARD = makeBoard({
  categories: { brown:"Food & Beverages", lightblue:"Technology", pink:"Electronics & Entertainment", orange:"Automobile", red:"Healthcare", yellow:"Fashion & Retail", green:"E-commerce", darkblue:"Energy & Petroleum", railroad:"Logistics & Transport", utility:"Banking & Finance" },
  brown: [["McDonald's","McDonald's","/logos/boards/mcdonalds.svg"],["Coca-Cola","Coca-Cola","/logos/boards/coca-cola.svg"]],
  lightblue: [["Apple","Apple","/logos/boards/apple.svg"],["Microsoft","Microsoft","/logos/boards/microsoft.svg"],["Samsung","Samsung","/logos/boards/samsung.svg"]],
  pink: [["Sony","Sony","/logos/boards/sony.svg"],["LG","LG","/logos/boards/lg.svg"],["Panasonic","Panasonic","/logos/boards/panasonic.svg"]],
  orange: [["Toyota","Toyota","/logos/boards/toyota.svg"],["BMW","BMW","/logos/boards/bmw.svg"],["Mercedes-Benz","Mercedes","/logos/boards/mercedes.svg"]],
  red: [["Pfizer","Pfizer","/logos/boards/pfizer.svg"],["Roche","Roche","/logos/boards/roche.svg"],["Novartis","Novartis","/logos/boards/novartis.svg"]],
  yellow: [["Nike","Nike","/logos/boards/nike.svg"],["Adidas","Adidas","/logos/boards/adidas.svg"],["Zara","Zara","/logos/boards/zara.svg"]],
  green: [["Amazon","Amazon","/logos/boards/amazon.svg"],["Alibaba","Alibaba","/logos/boards/alibaba.svg"],["eBay","eBay","/logos/boards/ebay.svg"]],
  darkblue: [["Shell","Shell","/logos/boards/shell.svg"],["Saudi Aramco","Aramco","/logos/boards/saudi-aramco.svg"]],
  railroads: [["FedEx","FedEx","/logos/boards/fedex.svg"],["Uber","Uber","/logos/boards/uber.svg"],["IKEA","IKEA","/logos/boards/ikea.svg"],["Nestlé","Nestlé","/logos/boards/nestle.svg"]],
  utilities: [["HSBC","HSBC","/logos/boards/hsbc.svg"],["JPMorgan Chase","JPMorgan","/logos/boards/jpmorgan.svg"]],
});

export const COUNTRIES_BOARD = makeBoard({
  categories: { brown:"Oceania", lightblue:"South America", pink:"Africa", orange:"North America", red:"Europe", yellow:"Asia", green:"Europe (West)", darkblue:"Global Powers", railroad:"Transport Hubs", utility:"Energy & Finance" },
  brown: [["Australia","Australia","https://flagcdn.com/w160/au.png"],["New Zealand","New Zealand","https://flagcdn.com/w160/nz.png"]],
  lightblue: [["Brazil","Brazil","https://flagcdn.com/w160/br.png"],["Argentina","Argentina","https://flagcdn.com/w160/ar.png"],["Chile","Chile","https://flagcdn.com/w160/cl.png"]],
  pink: [["South Africa","South Africa","https://flagcdn.com/w160/za.png"],["Egypt","Egypt","https://flagcdn.com/w160/eg.png"],["Nigeria","Nigeria","https://flagcdn.com/w160/ng.png"]],
  orange: [["Mexico","Mexico","https://flagcdn.com/w160/mx.png"],["Canada","Canada","https://flagcdn.com/w160/ca.png"],["United States","USA","https://flagcdn.com/w160/us.png"]],
  red: [["Spain","Spain","https://flagcdn.com/w160/es.png"],["Italy","Italy","https://flagcdn.com/w160/it.png"],["France","France","https://flagcdn.com/w160/fr.png"]],
  yellow: [["Thailand","Thailand","https://flagcdn.com/w160/th.png"],["South Korea","S. Korea","https://flagcdn.com/w160/kr.png"],["Japan","Japan","https://flagcdn.com/w160/jp.png"]],
  green: [["Netherlands","Netherlands","https://flagcdn.com/w160/nl.png"],["Switzerland","Switzerland","https://flagcdn.com/w160/ch.png"],["Germany","Germany","https://flagcdn.com/w160/de.png"]],
  darkblue: [["United Kingdom","UK","https://flagcdn.com/w160/gb.png"],["India","India","https://flagcdn.com/w160/in.png"]],
  railroads: [["Singapore","Singapore","https://flagcdn.com/w160/sg.png"],["United Arab Emirates","UAE","https://flagcdn.com/w160/ae.png"],["Sweden","Sweden","https://flagcdn.com/w160/se.png"],["Kenya","Kenya","https://flagcdn.com/w160/ke.png"]],
  utilities: [["Saudi Arabia","Saudi Arabia","https://flagcdn.com/w160/sa.png"],["China","China","https://flagcdn.com/w160/cn.png"]],
});

export const INDIAN_STATES_BOARD = makeBoard({
  categories: { brown:"Northeast India", lightblue:"East India", pink:"Central India", orange:"West India", red:"South India", yellow:"North India", green:"North India (Plains)", darkblue:"Economic Hubs", railroad:"Gateways", utility:"Resources & Power" },
  brown: [["Assam","Assam","/logos/boards/assam.svg"],["Sikkim","Sikkim","/logos/boards/sikkim.svg"]],
  lightblue: [["Bihar","Bihar","/logos/boards/bihar.svg"],["Odisha","Odisha","/logos/boards/odisha.svg"],["West Bengal","West Bengal","/logos/boards/west-bengal.svg"]],
  pink: [["Madhya Pradesh","Madhya Pradesh","/logos/boards/madhya-pradesh.svg"],["Chhattisgarh","Chhattisgarh","/logos/boards/chhattisgarh.svg"],["Jharkhand","Jharkhand","/logos/boards/jharkhand.svg"]],
  orange: [["Goa","Goa","/logos/boards/goa.svg"],["Gujarat","Gujarat","/logos/boards/gujarat.svg"],["Rajasthan","Rajasthan","/logos/boards/rajasthan.svg"]],
  red: [["Kerala","Kerala","/logos/boards/kerala.svg"],["Telangana","Telangana","/logos/boards/telangana.svg"],["Tamil Nadu","Tamil Nadu","/logos/boards/tamil-nadu.svg"]],
  yellow: [["Punjab","Punjab","/logos/boards/punjab.svg"],["Haryana","Haryana","/logos/boards/haryana.svg"],["Uttar Pradesh","Uttar Pradesh","/logos/boards/uttar-pradesh.svg"]],
  green: [["Himachal Pradesh","Himachal","/logos/boards/himachal-pradesh.svg"],["Uttarakhand","Uttarakhand","/logos/boards/uttarakhand.svg"],["Andhra Pradesh","Andhra Pradesh","/logos/boards/andhra-pradesh.svg"]],
  darkblue: [["Karnataka","Karnataka","/logos/boards/karnataka.svg"],["Maharashtra","Maharashtra","/logos/boards/maharashtra.svg"]],
  railroads: [["Delhi (NCR)","Delhi","/logos/boards/delhi-ncr.svg"],["Jammu & Kashmir","J&K","/logos/boards/jammu-and-kashmir.svg"],["Manipur","Manipur","/logos/boards/manipur.svg"],["Meghalaya","Meghalaya","/logos/boards/meghalaya.svg"]],
  utilities: [["Arunachal Pradesh","Arunachal","/logos/boards/arunachal-pradesh.svg"],["Tripura","Tripura","/logos/boards/tripura.svg"]],
});

export const BOARD_PRESETS: BoardPreset[] = [
  { id: "classic", name: "Classic Businesses", description: "The original business board.", board: CLASSIC_BOARD },
  { id: "india-business", name: "Indian Businesses", description: "Famous Indian companies.", board: INDIA_BUSINESS_BOARD },
  { id: "international", name: "International Businesses", description: "Global brands.", board: INTERNATIONAL_BOARD },
  { id: "countries", name: "Countries", description: "Buy countries around the world.", board: COUNTRIES_BOARD },
  { id: "indian-states", name: "Indian States", description: "Travel across India.", board: INDIAN_STATES_BOARD },
];

export const BOARD = CLASSIC_BOARD; // default/back-compat

export function getBoard(boardId?: string): Tile[] {
  return BOARD_PRESETS.find((b) => b.id === boardId)?.board ?? CLASSIC_BOARD;
}

export const PROPERTY_GROUPS: Record<string, number[]> = {
  brown: [1, 3],
  lightblue: [6, 8, 9],
  pink: [11, 13, 14],
  orange: [16, 18, 19],
  red: [21, 23, 24],
  yellow: [26, 27, 29],
  green: [31, 32, 34],
  darkblue: [37, 39],
};

export const RAILROADS = [5, 15, 25, 35];
export const UTILITIES = [12, 28];

export function getTile(index: number, boardId?: string): Tile {
  const board = getBoard(boardId);
  const normalized = ((index % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  return board[normalized];
}

export function isOwnable(tile: Tile): boolean {
  return tile.type === "property" || tile.type === "railroad" || tile.type === "utility";
}

export function isDevelopable(tile: Tile): boolean {
  return tile.type === "property";
}

export function groupTiles(color: PropertyColor | undefined): number[] {
  if (!color) return [];
  if (color === "railroad") return RAILROADS;
  if (color === "utility") return UTILITIES;
  return PROPERTY_GROUPS[color] ?? [];
}

/** Maps a board index to its 1-based row/column in the 11×11 board grid. */
export function tileGridPosition(index: number): { row: number; col: number } {
  if (index === 0) return { row: 11, col: 11 };
  if (index < 10) return { row: 11, col: 11 - index };
  if (index === 10) return { row: 11, col: 1 };
  if (index < 20) return { row: 11 - (index - 10), col: 1 };
  if (index === 20) return { row: 1, col: 1 };
  if (index < 30) return { row: 1, col: index - 19 };
  if (index === 30) return { row: 1, col: 11 };
  return { row: index - 29, col: 11 };
}

export type BoardSide = "bottom" | "left" | "top" | "right" | "corner";

export function tileSide(index: number): BoardSide {
  if (index % 10 === 0) return "corner";
  if (index < 10) return "bottom";
  if (index < 20) return "left";
  if (index < 30) return "top";
  return "right";
}

export function getGroupSize(color: PropertyColor | undefined): number {
  if (!color) return 0;
  return groupTiles(color).length;
}
