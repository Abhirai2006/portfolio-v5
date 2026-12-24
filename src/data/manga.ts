/**
 * The manga and manhwa on the shop's bookshelves (V99): the books the shows on the shelf come from, and some
 * well-known manhwa beside them. Covers are catalogue artwork from Kitsu, as in the list below the shop; they
 * are fetched through /api/public/poster and never stored in this repository.
 */
export type Book = { id: string; title: string; kind: "manga" | "manhwa"; cover: string };

export const books: Book[] = [
  {
    id: "38",
    title: "One Piece",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/38/poster_image/small-856c6f25c6a57d4f1d4570bb578af520.jpeg",
  },
  {
    id: "37",
    title: "Bleach",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/37/poster_image/small-26c1e5a8c80d830f9761da0c9e70d582.jpeg",
  },
  {
    id: "35",
    title: "Naruto",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/35/poster_image/7f4e275e7e43c5d7cbfe969e9bbe203d.jpg",
  },
  {
    id: "37280",
    title: "Demon Slayer: Kimetsu no Yaiba",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/37280/poster_image/small-4abcffd64f848e845d51a9ae7e857017.jpeg",
  },
  {
    id: "40815",
    title: "Jujutsu Kaisen",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/40815/poster_image/small-c333317ee0a509ac980527641fd2eba6.jpeg",
  },
  {
    id: "40546",
    title: "Hell's Paradise",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/40546/small.jpg",
  },
  {
    id: "54139",
    title: "Chainsaw Man",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/54139/poster_image/small-820164ca2c8731ee78c141ed2977e728.jpeg",
  },
  {
    id: "14916",
    title: "Attack on Titan",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/14916/small.jpg",
  },
  {
    id: "25541",
    title: "Mushoku Tensei: Jobless Reincarnation",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/25541/small.jpg",
  },
  {
    id: "54063",
    title: "The Aristocrat's Otherworldly Adventure",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/54063/small.jpg",
  },
  {
    id: "54238",
    title: "The Eminence in Shadow",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/54238/small.jpg",
  },
  {
    id: "54187",
    title: "The Misfit of Demon King Academy",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/54187/small.jpg",
  },
  {
    id: "26004",
    title: "My Hero Academia",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/26004/poster_image/small-a4a5de9ab5b2674bdf5b5eb9f6b59981.jpeg",
  },
  {
    id: "12619",
    title: "Haikyu!!",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/12619/poster_image/small-87cffc7316cffe3ba8b8cbdea29c654f.jpeg",
  },
  {
    id: "57",
    title: "Death Note",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/57/poster_image/small-9ccef4620fae674b979a8faaef57edf3.jpeg",
  },
  {
    id: "37533",
    title: "Classroom of the Elite",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/37533/small.jpg",
  },
  {
    id: "40278",
    title: "Tokyo Revengers",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/40278/poster_image/small-17918e81084293866f5e038395f9d891.jpeg",
  },
  {
    id: "27527",
    title: "Black Clover",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/27527/small.jpg",
  },
  {
    id: "10924",
    title: "Sword Art Online",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/10924/small.jpg",
  },
  {
    id: "54448",
    title: "Spy x Family",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/54448/poster_image/small-f6557ca0b0f4ed5342f4c44ff3587144.jpeg",
  },
  {
    id: "55857",
    title: "Mashle: Magic and Muscles",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/55857/poster_image/small-2542d4dfc57aa71d485bdccdc12905f1.jpeg",
  },
  {
    id: "37781",
    title: "Goblin Slayer",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/37781/small.jpg",
  },
  {
    id: "24208",
    title: "The Seven Deadly Sins",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/24208/small.jpg",
  },
  {
    id: "53928",
    title: "Blue Lock",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/53928/small.jpg",
  },
  {
    id: "39881",
    title: "The Wrong Way to Use Healing Magic",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/39881/small.jpg",
  },
  {
    id: "56428",
    title: "I Got a Cheat Skill in Another World",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/56428/poster_image/small-a5fee1e3c0295a2a1790ad8ba174db4b.jpeg",
  },
  {
    id: "24147",
    title: "One Punch Man",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/24147/poster_image/small-04249d9208e57a4f610ebbbaadcecc19.jpeg",
  },
  {
    id: "54114",
    title: "Solo Leveling",
    kind: "manhwa",
    cover: "https://media.kitsu.app/manga/poster_images/54114/small.jpg",
  },
  {
    id: "25436",
    title: "Tower of God",
    kind: "manhwa",
    cover:
      "https://media.kitsu.app/manga/25436/poster_image/small-c8c6a1e9438372bdd71711624046def0.jpeg",
  },
  {
    id: "35880",
    title: "The God of High School",
    kind: "manhwa",
    cover:
      "https://media.kitsu.app/manga/35880/poster_image/small-1b9914479432e7d000bbdc40db2a7893.jpeg",
  },
  {
    id: "56452",
    title: "Omniscient Reader",
    kind: "manhwa",
    cover:
      "https://media.kitsu.app/manga/56452/poster_image/small-f3d67d581298478b3a8f0e6d72b77603.jpeg",
  },
  {
    id: "54597",
    title: "The Beginning After the End",
    kind: "manhwa",
    cover:
      "https://media.kitsu.app/manga/54597/poster_image/small-2f09718c70b63b76559779b5d32b4137.jpeg",
  },
  {
    id: "39293",
    title: "Lookism",
    kind: "manhwa",
    cover:
      "https://media.kitsu.app/manga/39293/poster_image/small-d840868f74db860496883acdaf702770.jpeg",
  },
  {
    id: "23815",
    title: "Noblesse",
    kind: "manhwa",
    cover: "https://media.kitsu.app/manga/poster_images/23815/small.jpg",
  },
  {
    id: "40731",
    title: "Sweet Home",
    kind: "manhwa",
    cover:
      "https://media.kitsu.app/manga/40731/poster_image/small-cd9dd8e3b1291bbde087ad73cf25aac8.jpeg",
  },
  {
    id: "111",
    title: "Dragon Ball",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/111/poster_image/small-e363097dbb36341a0c095b2eb890d37b.jpeg",
  },
  {
    id: "60081",
    title: "Wind Breaker",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/60081/small.jpg",
  },
  {
    id: "39808",
    title: "I Want to Eat Your Pancreas",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/39808/small.jpg",
  },
  {
    id: "58003",
    title: "Reincarnated as the 7th Prince",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/58003/small.jpg",
  },
  {
    id: "35483",
    title: "That Time I Got Reincarnated as a Slime",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/35483/small.jpg",
  },
  {
    id: "56808",
    title: "Kaiju No. 8",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/56808/poster_image/small-f358a63c0e6c7661f5fbe797293e4c37.jpeg",
  },
  {
    id: "51379",
    title: "Record of Ragnarok",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/51379/small.jpg",
  },
  {
    id: "7176",
    title: "Tokyo Ghoul",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/7176/poster_image/small-eb8ce254f1180451d3b8a5c5faf63504.jpeg",
  },
  {
    id: "68",
    title: "Hunter x Hunter",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/68/poster_image/small-25344519469412e6fb3c1c1282a2a681.jpeg",
  },
  {
    id: "65424",
    title: "Wistoria: Wand and Sword",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/65424/poster_image/small-97c0a2a8b37c4c32863a4b0724650fd1.jpeg",
  },
  {
    id: "58159",
    title: "Sakamoto Days",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/58159/poster_image/small-1fb18244f49cd675e4f48f574558d7ab.jpeg",
  },
  {
    id: "59289",
    title: "Dandadan",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/59289/poster_image/small-da497dbc94563eaac47c8cf5b303efe8.jpeg",
  },
  {
    id: "61927",
    title: "Takopi's Original Sin",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/61927/poster_image/small-1dc70fcf2ac48ccac63c4d6e7c0ec8af.jpeg",
  },
  {
    id: "62553",
    title: "Gachiakuta",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/62553/poster_image/small-fb217c872553c650420696ae3502d1f3.jpeg",
  },
  {
    id: "69143",
    title: "The Water Magician",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/69143/poster_image/small-e1664b838c8dce354a96a581e9c98fc3.jpeg",
  },
  {
    id: "56355",
    title: "Frieren: Beyond Journey's End",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/56355/poster_image/small-42b971d503079132a1747971ab924ccd.jpeg",
  },
  {
    id: "36201",
    title: "Fire Force",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/36201/poster_image/small-fe42ea72124bf040e239a6e1c36d7a6a.jpeg",
  },
  {
    id: "63153",
    title: "The Fragrant Flower Blooms with Dignity",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/63153/poster_image/small-486a6679c84425914aaaa673da92f971.jpeg",
  },
  {
    id: "16529",
    title: "Your Lie in April",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/16529/poster_image/small-2f4cd3adb4cefd96b57a8068e196148e.jpeg",
  },
  {
    id: "61591",
    title: "Daemons of the Shadow Realm",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/61591/poster_image/small-639cfa26be6d5754788031d1dd2b09cc.jpeg",
  },
  {
    id: "38865",
    title: "Witch Hat Atelier",
    kind: "manga",
    cover: "https://media.kitsu.app/manga/poster_images/38865/small.jpg",
  },
  {
    id: "66",
    title: "Fullmetal Alchemist",
    kind: "manga",
    cover:
      "https://media.kitsu.app/manga/66/poster_image/small-15b3b8de1741979580efba5808ebd993.jpeg",
  },
];
