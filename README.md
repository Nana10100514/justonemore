# JUST ONEMORE STEP!

スマートフォンの背面カメラから歩行に近い動きを推定し、1歩ごとにスタンプを貯める体験のWebプロトタイプです。3スタンプごとにステッカー交換画面が表示され、交換後は取得記録をコレクションで確認できます。

## GitHub Pagesで公開する方法
1. GitHubで新しいリポジトリを作成。
2. このZIPを解凍し、index.html、style.css、app.js、motion.js、assetsフォルダ、README.mdをリポジトリ直下にアップロード（Commit changes）。
3. リポジトリの Settings → Pages を開く。
4. Build and deployment の Source を Deploy from a branch にして、main ブランチ、/(root) を選択し Save。
5. 表示されたHTTPSの公開URLをスマートフォンのSafariまたはChromeで開き、カメラへのアクセスを許可。

ファイルをローカルで直接ダブルクリックするとブラウザの仕様でカメラやJavaScriptモジュールが動作しない場合があります。HTTPS配信、または開発用のlocalhostで確認してください。

## ファイル構成
- index.html — 全6画面の構成
- style.css — デザイン
- app.js — 画面遷移、ポイント、交換履歴、カメラ起動と処理
- motion.js — カメラ映像を端末内で解析する歩行検知
- assets/ — オリジナル画面・スタンプ・ステッカー素材

## 注意
- サーバー不要・外部ライブラリ不要。映像は端末内で解析し、画像や動画を送信・保存しません。
- ポイント・交換履歴は端末のブラウザのlocalStorageに保存します。
- カメラによる歩数は推定値で、環境やスマートフォンの持ち方により精度が変わります。
- 交換操作は試作品用の簡易確認です。実運用する場合は店員認証などが必要です。
