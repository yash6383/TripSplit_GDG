export interface StopSuggestion {
  cityLabel: string;
  placesToVisit: string[];
  localFood: string[];
  travelTip: string;
}

const CURATED_SUGGESTIONS: Record<string, Omit<StopSuggestion, "cityLabel">> = {
  delhi: {
    placesToVisit: ["India Gate", "Humayun's Tomb", "Qutub Minar"],
    localFood: ["Chole Bhature", "Paranthe Wali Gali Parathas", "Chaat"],
    travelTip: "Start early (before 8 AM) to beat NH-48 / Yamuna Expressway traffic.",
  },
  agra: {
    placesToVisit: ["Taj Mahal", "Agra Fort", "Mehtab Bagh"],
    localFood: ["Agra Petha", "Bedai & Jalebi", "Mughlai Paratha"],
    travelTip: "Sunrise entry at Taj Mahal Eastern Gate minimizes queues.",
  },
  jaipur: {
    placesToVisit: ["Amber Fort", "Hawa Mahal", "City Palace"],
    localFood: ["Dal Baati Churma", "Pyaaz Kachori", "Ghevar"],
    travelTip: "Group Amber Fort and Jal Mahal together in the morning loop.",
  },
  ajmer: {
    placesToVisit: ["Ajmer Sharif Dargah", "Ana Sagar Lake", "Adhai Din Ka Jhonpra"],
    localFood: ["Kadhi Kachori", "Sohan Halwa"],
    travelTip: "Short ~30 min detour from Kishangarh before ascending to Pushkar.",
  },
  pushkar: {
    placesToVisit: ["Brahma Temple", "Pushkar Lake Ghats", "Savitri Mata Ropeway"],
    localFood: ["Pushkar Malpua", "Dal Baati", "Rose Lassi"],
    travelTip: "Evening aarti at Varaha Ghat is walkable from the central market.",
  },
  udaipur: {
    placesToVisit: ["City Palace", "Lake Pichola Boat Ride", "Fateh Sagar Lake"],
    localFood: ["Gatte ki Sabzi", "Mirchi Bada", "Kachori"],
    travelTip: "Old City lanes are narrow; reserve scooters or auto-rickshaws locally.",
  },
  ahmedabad: {
    placesToVisit: ["Sabarmati Ashram", "Adalaj Stepwell", "Manek Chowk"],
    localFood: ["Khaman Dhokla", "Fafda Jalebi", "Gujarati Thali"],
    travelTip: "Manek Chowk night street food market opens after 8:30 PM.",
  },
  mumbai: {
    placesToVisit: ["Gateway of India", "Marine Drive", "Elephanta Caves"],
    localFood: ["Vada Pav", "Pav Bhaji", "Bombay Sandwich"],
    travelTip: "Use local trains or suburban Metro during peak evening rush hours.",
  },
  goa: {
    placesToVisit: ["Fort Aguada", "Baga / Palolem Beach", "Basilica of Bom Jesus"],
    localFood: ["Goan Fish Curry", "Bebinca", "Prawn Balchao"],
    travelTip: "Pre-rented two-wheelers work best between North Goa beaches.",
  },
  manali: {
    placesToVisit: ["Solang Valley", "Hadimba Temple", "Old Manali"],
    localFood: ["Siddu", "Trout Fish", "Tibetan Thukpa"],
    travelTip: "Buffer 1–2 extra hours for mountain highway weather slowdowns.",
  },
  rishikesh: {
    placesToVisit: ["Laxman Jhula", "Triveni Ghat", "Beatles Ashram"],
    localFood: ["Aloo Poori", "Garhwali Thali", "Ginger Lemon Tea"],
    travelTip: "Attend Ganga Aarti at Parmarth Niketan around 5:30 PM.",
  },
  varanasi: {
    placesToVisit: ["Dashashwamedh Ghat", "Kashi Vishwanath Corridor", "Sarnath"],
    localFood: ["Kachori Sabzi", "Banarasi Paan", "Malaiyo"],
    travelTip: "Sunrise boat rides start near Assi Ghat around 5:30 AM.",
  },
  bengaluru: {
    placesToVisit: ["Lalbagh Botanical Garden", "Cubbon Park", "MG Road"],
    localFood: ["Masala Dosa", "Filter Coffee", "Bisi Bele Bath"],
    travelTip: "Metro rail avoids Outer Ring Road and Silk Board bottlenecks.",
  },
};

/**
 * Deterministic, offline-safe stop suggestions (places to visit, local cuisine,
 * and transit planning tips) for route stops without relying on external APIs.
 */
export function getStopSuggestions(
  stopName: string,
  address?: string | null
): StopSuggestion {
  const haystack = `${stopName} ${address ?? ""}`.toLowerCase();

  for (const [key, data] of Object.entries(CURATED_SUGGESTIONS)) {
    if (haystack.includes(key)) {
      return {
        cityLabel: stopName,
        ...data,
      };
    }
  }

  return {
    cityLabel: stopName,
    placesToVisit: [
      `${stopName} Central Heritage Walk`,
      `${stopName} Main Market & Viewpoint`,
    ],
    localFood: ["Regional Thali", "Popular Local Street Snacks"],
    travelTip: "Confirm check-in timings and shared transport pickup spots in advance.",
  };
}
