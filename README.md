# Mail Copy — Thunderbird Extension

メール表示時にワンクリックで本文・件名・日時・ヘッダ情報をクリップボードにコピーする拡張機能です。

## インストール

1. Thunderbird を開く
2. メニュー → **アドオンとテーマ** → 歯車アイコン → **ファイルからアドオンをインストール**
3. `mail-copy-extension.zip` を選択

または開発用:
1. `about:debugging` を開く
2. **一時的なアドオンを読み込む** → `manifest.json` を選択

## 使い方

メール表示時、返信・転送ボタンの右端に **「コピー」ボタン** が追加されます。
クリックするとテンプレートに従ってメール情報がクリップボードにコピーされます。

## 設定

ツールバーの拡張機能アイコンをクリック、またはアドオンマネージャーの「設定」から開きます。

### テンプレートのプレースホルダ

| プレースホルダ  | 内容         |
|----------------|--------------|
| `{{subject}}`   | 件名         |
| `{{from}}`      | 差出人       |
| `{{to}}`        | 宛先         |
| `{{cc}}`        | CC           |
| `{{bcc}}`       | BCC          |
| `{{date}}`      | 受信日時     |
| `{{body}}`      | 本文         |
| `{{message_id}}`| Message-ID   |
| `{{folder}}`    | フォルダ名   |
| `{{headers}}`   | 全ヘッダ情報 |

### 条件ブロック

CC が空のとき行ごと消したい場合:
```
{{#if cc}}【CC】{{cc}}
{{/if}}
```

### 日付フォーマット

`YYYY` `MM` `DD` `HH` `mm` `ss` のトークンを自由に組み合わせ:
- `YYYY/MM/DD HH:mm:ss` → `2026/04/22 14:35:00`
- `YYYY年MM月DD日` → `2026年04月22日`

## 設定の保存先

`browser.storage.local` を使用しています（Thunderbirdの標準WebExtension API）。
`localStorage` は Thunderbird 拡張機能では利用不可のため使用していません。

## 動作確認環境

- Thunderbird 115 (ESR) 以降
- Manifest V2 ベース

## ファイル構成

```
mail-copy-extension/
├── manifest.json       # 拡張機能定義
├── background.js       # メッセージ取得・テンプレート展開
├── content/
│   ├── content.js      # ボタン注入・クリップボード書き込み
│   └── content.css     # ボタン・トーストのスタイル
├── options/
│   ├── options.html    # 設定画面
│   └── options.js      # 設定画面のロジック
└── icons/
    └── icon.svg
```
