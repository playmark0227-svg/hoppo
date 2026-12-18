# 北方領土ステータスのクレジット

北方領土について学ぶためのアプリです。運営：ViFight。

## Character / キャラクター

### `assets/characters/mascot-main.png` / `mascot-tea.png` / `mascot-face.png`
- **名称:** しろくまくん
- **モデル:** しろくま（北の海のイメージ）
- **著作者:** 久保歩夢（屋号 ViFight）
- **権利:** © 久保歩夢 / ViFight — 本アプリのために描き下ろされたオリジナルキャラクター。
- **備考:** `mascot-main.png` は正面ポーズ、`mascot-tea.png` はお茶を持つポーズ、`mascot-face.png` は
  丸型アバター・階級認定証・アプリアイコン用のバストアップ。いずれも同一の原画から生成しています。
  アプリアイコンは四島をイメージした背景の手前に同キャラクターを配置したイラストです。
  `assets/images/icon-source.png` から `scripts/render-app-icons.cjs` でPWA・LINE用サイズを生成します。

---

## 写真と地図

各作品名から Wikimedia Commons の原典へ移動できます。配信用に縮小・圧縮し、北方四島の地図は JPEG 形式に変換しています。
表示枠に合わせて画像の一部を切り取って表示する場合があります。加工後の画像にも原典と同じライセンスを適用します。

| 作品・出典 | ファイル（assets/images/hoppou/） | 作者・提供元 | ライセンス |
|---|---|---|---|
| [択捉島の火山](https://commons.wikimedia.org/wiki/File:Iturup_Baransky_volcano.jpg) | `iturup-volcano.jpg` | Vera.vvo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [択捉島の海岸](https://commons.wikimedia.org/wiki/File:Iturup_ocean_coast.jpg) | `iturup-coast.jpg` | Vera.vvo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [知床から見た国後島](https://commons.wikimedia.org/wiki/File:View_of_Kunashir_from_Shiretoko_20140811.jpg) | `kunashir-view.jpg` | Suicasmo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [色丹島](https://commons.wikimedia.org/wiki/File:%D0%9E%D1%81%D1%82%D1%80%D0%BE%D0%B2_%D0%A8%D0%B8%D0%BA%D0%BE%D1%82%D0%B0%D0%BD.jpg) | `shikotan.jpg` | Витольд Муратов | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [納沙布岬の記念碑](https://commons.wikimedia.org/wiki/File:The_easternmost_point_of_Japan_with_the_Hinomaru_flag_20190903.jpg) | `easternmost-point.jpg` | Ryo FUKAsawa | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| [納沙布岬](https://commons.wikimedia.org/wiki/File:CapeNosappu.jpg) | `cape-nosappu.jpg` | Douglas P. Perkins | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [北方四島の地図](https://commons.wikimedia.org/wiki/File:Kuril-Islands-Northern-Territories-of-Japan-Map.png) | `four-islands-map.jpg` | DEMIS World Map Server | Public Domain |
| [歯舞群島の地図](https://commons.wikimedia.org/wiki/File:Habomai_islands-demis.png) | `habomai-map.png` | DEMIS World Map Server | Public Domain |
| [知床半島の流氷](https://commons.wikimedia.org/wiki/File:Hokkaido-Drift_ice,_Shiretoko_Peninsula-xl.jpg) | `drift-ice.jpg` | kkawamura | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [花咲ガニ](https://commons.wikimedia.org/wiki/File:Paralithodes_brevipes.jpg) | `hanasaki-crab.jpg` | A. C. Tatarinov | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [クリオネ](https://commons.wikimedia.org/wiki/File:Clione_limacina.jpg) | `clione.jpg` | Jeff Hannigan (NOAA) | Public Domain |

## フォント

[Google Fonts](https://fonts.google.com/)：Zen Maru Gothic、Yuji Syuku（SIL Open Font License）。

## 同梱ライブラリ

- Firebase Web SDK: Apache-2.0。`client/firebase-entry.js` から同梱。
- jsQR 1.4.0: Apache-2.0。`client/qr-entry.js` から同梱。
- LINE LIFF 2.31.2: LINE Developers Agreementに基づく利用。`client/line-entry.js` から同梱。公式のnpmパッケージを使用しています。
- qrcode 1.5.4: MIT。管理画面のQR画像生成に使用。
- Lucide 0.468.0: ISC。管理画面の操作アイコンに使用。
- dijkstrajs: MIT。qrcodeの依存。上記管理画面バンドルのライセンス本文は `js/vendor/ADMIN-LICENSES.txt` に同梱。

---

掲載についてのご連絡は [ViFightのお問い合わせ](https://vifight.com/#contact) へお願いします。
