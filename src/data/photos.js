// Photos used around the site. All are free to use under the Unsplash License
// (https://unsplash.com/license); credited in the footer as a courtesy.
const base = import.meta.env.BASE_URL || "./";

export const PHOTOS = {
  skyline: { src: `${base}images/freetown-skyline.jpg`, alt: "Freetown seen from above, with the sea behind", by: "Abdulai Sayni" },
  sunset: { src: `${base}images/freetown-sunset.jpg`, alt: "Freetown rooftops at sunset", by: "Bunting Kargbo" },
  building: { src: `${base}images/freetown-building.jpg`, alt: "A white colonial-era building with a red roof in Freetown", by: "Bunting Kargbo" },
  market: { src: `${base}images/freetown-market.jpg`, alt: "A busy street market in Freetown", by: "Abdulai Sayni" },
  beach: { src: `${base}images/lumley-beach.jpg`, alt: "People playing football on a beach below green mountains", by: "Random Institute" },
  aerial: { src: `${base}images/aerial-beach.jpg`, alt: "Aerial view of a white sand beach and turquoise sea", by: "radwan skeiky" },
  children: { src: `${base}images/children.jpg`, alt: "A group of smiling children", by: "Annie Spratt" },
  elders: { src: `${base}images/elders.jpg`, alt: "Elders gathered together, smiling", by: "Random Institute" },
};

export const PHOTO_CREDITS = [...new Set(Object.values(PHOTOS).map((p) => p.by))];
