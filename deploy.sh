#!/bin/bash

# 家計簿アプリ - GitHub Pagesデプロイスクリプト

echo "📦 家計簿アプリをGitHub Pagesにデプロイします"
echo ""

# Gitリポジトリの初期化確認
if [ ! -d ".git" ]; then
    echo "⚠️  Gitリポジトリが初期化されていません"
    echo "以下のコマンドを実行してください:"
    echo ""
    echo "  git init"
    echo "  git add ."
    echo "  git commit -m 'Initial commit: 家計簿PWA'"
    echo "  git remote add origin https://github.com/your-username/kakeibo-app.git"
    echo "  git branch -M main"
    echo "  git push -u origin main"
    echo ""
    exit 1
fi

# ファイルをステージング
echo "📝 変更をステージング中..."
git add .

# コミット
echo "💾 コミット中..."
read -p "コミットメッセージを入力してください: " commit_message
git commit -m "$commit_message"

# プッシュ
echo "🚀 GitHub にプッシュ中..."
git push origin main

echo ""
echo "✅ デプロイ完了！"
echo ""
echo "数分後に以下のURLでアプリが利用可能になります:"
echo "https://your-username.github.io/kakeibo-app/"
echo ""
echo "📝 GitHub Pagesの設定を確認してください:"
echo "Settings > Pages > Source: main branch"
