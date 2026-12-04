/**
 * 利用規約本文 (3言語: 日本語 / English / Bahasa Indonesia)。
 * Terms of Service body (trilingual: Japanese / English / Bahasa Indonesia).
 * Isi Ketentuan Layanan (tiga bahasa: Jepang / Inggris / Indonesia).
 *
 * 免責境界 (AGENTS.md §4 / DISCLAIMER_BY_LANG) を遵守し、既存の DISCLAIMER_BY_LANG
 * は削除・弱体化しない (src/disclaimers.ts の正本は不変)。
 * Respects the disclaimer boundary (AGENTS.md §4 / DISCLAIMER_BY_LANG) and does
 * not remove or weaken the canonical DISCLAIMER_BY_LANG in src/disclaimers.ts.
 */

/** 最終更新日 / Last updated / Terakhir diperbarui (ISO 8601). */
export const TERMS_OF_SERVICE_LAST_UPDATED = "2026-12-04";

/** 問い合わせ先 / Contact / Kontak. */
export const TERMS_OF_SERVICE_CONTACT = "info@sugu-kuru.co.jp";

/** 運営事業者 / Service operator. */
export const TERMS_OF_SERVICE_OPERATOR = "スグクル株式会社 (SUGUKURU CO., LTD.)";

/** 所在地 / Address. */
export const TERMS_OF_SERVICE_ADDRESS =
  "〒899-4332 鹿児島県霧島市国分中央１丁目２−３２ ポーラビル３階";

const JA = `SSW Compass 利用規約
================================================

事業者: ${TERMS_OF_SERVICE_OPERATOR}
所在地: ${TERMS_OF_SERVICE_ADDRESS}
問い合わせ: ${TERMS_OF_SERVICE_CONTACT}
最終更新日: ${TERMS_OF_SERVICE_LAST_UPDATED}

1. サービスの性質
   SSW Compass（以下「本サービス」）は、日本の特定技能（SSW）ビザ手続きに関する
   一般情報を、出入国在留管理庁等の一次情報源に基づいて提供する、匿名・読み取り中心の
   MCP（Model Context Protocol）アプリです。

2. 情報提供のみであること
   本サービスは法律相談・行政書士業務を行いません。改正行政書士法第19条に定める
   情報提供の範囲内で運用されます。個別の申請・在留資格の判断は、行政書士・弁護士・
   登録支援機関などの専門家、または出入国在留管理庁にご確認ください。

3. 保証の否認
   本サービスは「現状有姿」で提供されます。情報の正確性・完全性・最新性について、
   明示または黙示を問わずいかなる保証も行いません。一次情報源の改正が本サービスの
   反映に先行する場合があります。

4. 禁止事項
   - 個人情報（氏名・在留カード番号・パスポート番号・マイナンバー・完全な生年月日）の入力
   - 本サービスを利用した不正就労の助長、その他法令に違反する行為
   - 本サービスの誤用によって生じた結果について、本サービスが責任を負うものと誤認させる行為

5. 責任の制限
   法令上許容される最大限の範囲で、本サービスの利用または利用不能により生じた損害について、
   ${TERMS_OF_SERVICE_OPERATOR}は、当社の故意または重大な過失による場合を除き責任を負いません。

6. Pro（有料）ワークフローの取扱い
   Pro tier の書類パッケージ生成・行政書士承認記録は、OAuth 認証と Human-in-the-Loop
   承認ゲートを経た認証済みユーザーのみが利用できます。入管様式 PDF は改変せず、
   記入値 CSV と公式リンクのみを提供します。本サービスが官公署への申請代行を行うことは
   ありません。

7. 規約の変更
   本規約を変更する場合、本ページに最終更新日を記載します。

8. 準拠法
   本規約は日本法に準拠します。

9. お問い合わせ
   ${TERMS_OF_SERVICE_CONTACT}

関連: プライバシーポリシー（/privacy）、免責事項は各ツールの応答に含まれます。`;

const EN = `SSW Compass Terms of Service
================================================

Operator: ${TERMS_OF_SERVICE_OPERATOR}
Address: ${TERMS_OF_SERVICE_ADDRESS}
Contact: ${TERMS_OF_SERVICE_CONTACT}
Last Updated: ${TERMS_OF_SERVICE_LAST_UPDATED}

1. Nature of the Service
   SSW Compass ("the Service") is an anonymous, read-focused MCP (Model Context
   Protocol) app that provides general information about Japanese Specified
   Skilled Worker (SSW / 特定技能) visa procedures, grounded in official sources
   such as the Immigration Services Agency of Japan.

2. Information Only
   The Service does not provide legal advice or gyoseishoshi (immigration
   scrivener) services. It operates within the scope of information provision
   permitted under the amended Gyoseishoshi Act Article 19. For individual
   applications or status determinations, consult a certified gyoseishoshi,
   attorney, registered support organization, or the Immigration Services
   Agency directly.

3. Disclaimer of Warranties
   The Service is provided "as is." We make no warranty, express or implied,
   as to the accuracy, completeness, or currency of any information. Primary
   source amendments may precede their reflection in the Service.

4. Prohibited Uses
   - Submitting personal identifiers (names, residence card numbers, passport
     numbers, individual numbers, full dates of birth)
   - Using the Service to facilitate illegal employment or any other unlawful
     conduct
   - Misrepresenting the Service as responsible for outcomes arising from its
     misuse

5. Limitation of Liability
   To the maximum extent permitted by law, ${TERMS_OF_SERVICE_OPERATOR} is not liable for
   damages arising from use of or inability to use the Service, except in cases of
   willful misconduct or gross negligence.

6. Pro (Paid) Workflows
   Pro-tier document package generation and gyoseishoshi approval recording
   are available only to authenticated users who have passed OAuth
   authentication and Human-in-the-Loop approval gates. Official immigration
   form PDFs are never modified; only value CSVs and official links are
   provided. The Service never files applications with government authorities
   on a user's behalf.

7. Changes to These Terms
   When these Terms are updated, the last-updated date on this page will be
   revised.

8. Governing Law
   These Terms are governed by the laws of Japan.

9. Contact
   ${TERMS_OF_SERVICE_CONTACT}

Related: Privacy Policy (/privacy). Disclaimers are included in every tool response.`;

const ID = `Ketentuan Layanan SSW Compass
================================================

Pengelola: ${TERMS_OF_SERVICE_OPERATOR}
Alamat: ${TERMS_OF_SERVICE_ADDRESS}
Kontak: ${TERMS_OF_SERVICE_CONTACT}
Terakhir Diperbarui: ${TERMS_OF_SERVICE_LAST_UPDATED}

1. Sifat Layanan
   SSW Compass ("Layanan") adalah aplikasi MCP (Model Context Protocol) anonim
   dan berfokus pada baca yang menyediakan informasi umum tentang prosedur visa
   Pekerja Berketerampilan Spesifik (SSW / 特定技能) Jepang, berdasarkan sumber
   resmi seperti Badan Layanan Imigrasi Jepang.

2. Hanya Informasi
   Layanan ini tidak memberikan nasihat hukum atau layanan gyoseishoshi. Layanan
   beroperasi dalam lingkup penyediaan informasi yang diizinkan berdasarkan
   Gyoseishoshi Act Pasal 19 yang diubah. Untuk permohonan atau penentuan status
   individu, konsultasikan dengan gyoseishoshi bersertifikat, pengacara,
   organisasi dukungan terdaftar, atau langsung ke Badan Layanan Imigrasi.

3. Penafian Garansi
   Layanan disediakan "sebagaimana adanya." Kami tidak memberikan garansi,
   tersurat maupun tersirat, atas keakuratan, kelengkapan, atau kemutakhiran
   informasi apa pun. Perubahan sumber resmi dapat terjadi sebelum tercermin
   dalam Layanan.

4. Penggunaan yang Dilarang
   - Mengirimkan identitas pribadi (nama, nomor kartu izin tinggal, nomor
     paspor, nomor individu, tanggal lahir lengkap)
   - Menggunakan Layanan untuk memfasilitasi pekerjaan ilegal atau perbuatan
     melanggar hukum lainnya
   - Menyatakan secara salah bahwa Layanan bertanggung jawab atas akibat dari
     penyalahgunaannya

5. Batasan Tanggung Jawab
   Sejauh diizinkan oleh hukum, ${TERMS_OF_SERVICE_OPERATOR} tidak bertanggung jawab atas
   kerugian yang timbul dari penggunaan atau ketidakmampuan menggunakan
   Layanan, kecuali dalam kasus kesengajaan atau kelalaian berat.

6. Alur Kerja Pro (Berbayar)
   Pembuatan paket dokumen tingkat Pro dan pencatatan persetujuan gyoseishoshi
   hanya tersedia bagi pengguna terautentikasi yang telah melewati autentikasi
   OAuth dan gerbang persetujuan Human-in-the-Loop. PDF formulir imigrasi
   resmi tidak pernah diubah; hanya CSV nilai dan tautan resmi yang disediakan.
   Layanan tidak pernah mengajukan permohonan ke otoritas pemerintah atas nama
   pengguna.

7. Perubahan Ketentuan
   Saat Ketentuan ini diperbarui, tanggal pembaruan terakhir di halaman ini
   akan direvisi.

8. Hukum yang Berlaku
   Ketentuan ini diatur oleh hukum Jepang.

9. Kontak
   ${TERMS_OF_SERVICE_CONTACT}

Terkait: Kebijakan Privasi (/privacy). Penafian disertakan dalam setiap respons alat.`;

/**
 * /terms で配信する全文 (3言語連結)。
 * Full text served at /terms (trilingual).
 * Teks lengkap yang disajikan di /terms (tiga bahasa).
 */
export const TERMS_OF_SERVICE_TEXT = [JA, EN, ID].join(
  "\n\n------------------------------------------------\n\n",
);
