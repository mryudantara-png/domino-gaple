export const AVATARS = [
  {
    id: "kodok",
    label: "Kodok",
    image: "assets/avatar-kodok.jpg",
    gradient: "linear-gradient(135deg, #2dd4bf, #0f766e)"
  },
  {
    id: "putri",
    label: "Putri",
    image: "assets/avatar-putri.jpg",
    gradient: "linear-gradient(135deg, #fb923c, #0d9488)"
  },
  {
    id: "kucing",
    label: "Kucing",
    image: "assets/avatar-kucing.jpg",
    gradient: "linear-gradient(135deg, #fbbf24, #b45309)"
  },
  {
    id: "sultan",
    label: "Sultan",
    image: "assets/avatar-sultan.jpg",
    gradient: "linear-gradient(135deg, #34d399, #065f46)"
  },
  {
    id: "naga",
    label: "Naga",
    image: "assets/avatar-naga.jpg",
    gradient: "linear-gradient(135deg, #22c55e, #064e3b)"
  },
  {
    id: "macan",
    label: "Macan",
    image: "assets/avatar-macan.jpg",
    gradient: "linear-gradient(135deg, #f97316, #9a3412)"
  },
  {
    id: "garuda",
    label: "Garuda",
    image: "assets/avatar-garuda.jpg",
    gradient: "linear-gradient(135deg, #38bdf8, #0369a1)"
  },
  {
    id: "bos",
    label: "Bos",
    image: "assets/avatar-bos.jpg",
    gradient: "linear-gradient(135deg, #c084fc, #4c1d95)"
  }
];

export const BOT_AVATAR = {
  id: "bot",
  label: "Bot",
  image: "assets/avatar-bot.jpg",
  gradient: "linear-gradient(135deg, #14b8a6, #134e4a)"
};

/**
 * Find an avatar descriptor by ID (supporting both human avatars and the Bot dealer).
 * @param {string} id
 * @returns {{id: string, label: string, image: string, gradient: string}}
 */
export function getAvatarById(id) {
  if (id === BOT_AVATAR.id) return BOT_AVATAR;
  return AVATARS.find((avatar) => avatar.id === id) || AVATARS[0];
}
