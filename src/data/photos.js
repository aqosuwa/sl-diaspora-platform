// Photos used around the site. All are free to use under the Unsplash License
// (https://unsplash.com/license); credited in the footer as a courtesy.
const base = import.meta.env.BASE_URL || "./";

export const PHOTOS = {
  skyline: { src: `${base}images/freetown-skyline.jpg`, alt: "Freetown seen from above, with the sea behind", by: "Abdulai Sayni" },
  sunset: { src: `${base}images/freetown-sunset.jpg`, alt: "Freetown rooftops at sunset", by: "Bunting Kargbo" },
  building: { src: `${base}images/freetown-building.jpg`, alt: "A white colonial-era building with a red roof in Freetown", by: "Bunting Kargbo" },
  market: { src: `${base}images/freetown-market.jpg`, alt: "A busy street market in Freetown", by: "Abdulai Sayni" },
  aerial: { src: `${base}images/aerial-beach.jpg`, alt: "Aerial view of a white sand beach and turquoise sea", by: "radwan skeiky" },
  community: { src: `${base}images/community-carnival.jpg`, alt: "A father carrying his daughter on his shoulders at Notting Hill Carnival, London", by: "Glodi Miessi", pos: "center 20%" },
  events: { src: `${base}images/events-carnival.jpg`, alt: "A crowd enjoying Notting Hill Carnival in London", by: "Glodi Miessi" },
  youth: { src: `${base}images/youth-london.jpg`, alt: "A young man with a camera on Oxford Street, London", by: "Collins Lesulie", pos: "center 22%" },
};

export const PHOTO_CREDITS = [...new Set(Object.values(PHOTOS).map((p) => p.by))];
