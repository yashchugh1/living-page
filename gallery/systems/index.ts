import docs from "./docs.json";
import docsPicture from "./docs.jpg";
import films from "./films.json";
import filmsPicture from "./films.jpg";
import fraud from "./fraud.json";
import fraudPicture from "./fraud.jpg";
import tickets from "./tickets.json";
import ticketsPicture from "./tickets.jpg";

/** Ready systems. The picture is a view of the 3D world, for the list. */
export const systems: { id: string; system: unknown; picture: string }[] = [
  { id: "sys-fraud", system: fraud, picture: fraudPicture }, { id: "sys-docs", system: docs, picture: docsPicture },
  { id: "sys-films", system: films, picture: filmsPicture }, { id: "sys-tickets", system: tickets, picture: ticketsPicture },
];
