#!/bin/bash

# 家計簿アプリ - ローカル開発サーバー起動スクリプト

echo "🚀 家計簿アプリを起動しています..."
echo ""
echo "ブラウザで以下のURLを開いてください:"
echo "http://localhost:8000"
echo ""
echo "終了するには Ctrl+C を押してください"
echo ""

# Python 3の簡易HTTPサーバーを起動
python3 -m http.server 8000
