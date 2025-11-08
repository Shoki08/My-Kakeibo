const { useState, useEffect, useRef } = React;

// Pyodide管理
let pyodideInstance = null;
let pyodideLoading = false;

// Pyodideの初期化
async function initPyodide() {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoading) {
    // 既にロード中の場合は待機
    while (!pyodideInstance) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return pyodideInstance;
  }
  
  pyodideLoading = true;
  try {
    pyodideInstance = await loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/"
    });
    
    // 必要なパッケージをロード
    await pyodideInstance.loadPackage(['numpy', 'scikit-learn']);
    
    console.log('Pyodide initialized successfully');
    return pyodideInstance;
  } catch (error) {
    console.error('Failed to initialize Pyodide:', error);
    pyodideLoading = false;
    throw error;
  }
}

// データ管理用のヘルパー関数
const storage = {
  get: (key, defaultValue) => {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : defaultValue;
  },
  set: (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

// カテゴリマスタ
const EXPENSE_CATEGORIES = [
  { id: 'food', name: '食費', icon: '🍜' },
  { id: 'transport', name: '交通費', icon: '🚃' },
  { id: 'shopping', name: '買い物', icon: '🛍️' },
  { id: 'entertainment', name: '娯楽', icon: '🎮' },
  { id: 'medical', name: '医療', icon: '🏥' },
  { id: 'education', name: '教育', icon: '📚' },
  { id: 'utility', name: '日用品', icon: '🧴' },
  { id: 'other', name: 'その他', icon: '📦' }
];

const PAYMENT_METHODS = [
  { id: 'rakuten', name: '楽天カード', icon: '💳' },
  { id: 'cash', name: '現金', icon: '💴' },
  { id: 'other', name: 'その他', icon: '💰' }
];

const QUICK_AMOUNTS = [100, 300, 500, 1000, 3000, 5000];

// トースト通知コンポーネント
function Toast({ message, type, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 2000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`toast ${type}`}>
      {message}
    </div>
  );
}

// メインアプリケーション
function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [totalAssets, setTotalAssets] = useState(() => storage.get('totalAssets', 0));
  const [monthlyIncome, setMonthlyIncome] = useState(() => storage.get('monthlyIncome', []));
  const [fixedCosts, setFixedCosts] = useState(() => storage.get('fixedCosts', []));
  const [expenses, setExpenses] = useState(() => storage.get('expenses', []));
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [editingFixedCost, setEditingFixedCost] = useState(null);
  const [showAnnualIncome, setShowAnnualIncome] = useState(false);
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);

  // データを保存
  useEffect(() => {
    storage.set('totalAssets', totalAssets);
  }, [totalAssets]);

  useEffect(() => {
    storage.set('monthlyIncome', monthlyIncome);
  }, [monthlyIncome]);

  useEffect(() => {
    storage.set('fixedCosts', fixedCosts);
  }, [fixedCosts]);

  useEffect(() => {
    storage.set('expenses', expenses);
  }, [expenses]);

  // 現在の月の収入・支出・固定費を計算
  const getCurrentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  const currentMonth = getCurrentMonth();

  const currentMonthIncome = monthlyIncome
    .filter(i => i.month === currentMonth)
    .reduce((sum, i) => sum + i.amount, 0);

  const currentMonthFixedCosts = fixedCosts
    .filter(f => f.isActive)
    .reduce((sum, f) => sum + f.amount, 0);

  const currentMonthExpenses = expenses
    .filter(e => e.date.startsWith(currentMonth))
    .reduce((sum, e) => sum + e.amount, 0);

  const remainingBalance = currentMonthIncome - currentMonthFixedCosts - currentMonthExpenses;

  // トースト表示
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // フォーマット関数
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('ja-JP', {
      style: 'currency',
      currency: 'JPY'
    }).format(amount);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };

  // ダッシュボード
  function Dashboard() {
    const todayExpenses = expenses
      .filter(e => e.date === new Date().toISOString().split('T')[0])
      .reduce((sum, e) => sum + e.amount, 0);

    const recentExpenses = expenses
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 10);

    return (
      <div className="content">
        <div className="balance-card">
          <div className="balance-item">
            <div className="balance-label">総財産</div>
            <div className="balance-amount">{formatCurrency(totalAssets)}</div>
          </div>
          <div className="balance-divider"></div>
          <div className="balance-item">
            <div className="balance-label">今月の収入</div>
            <div className="balance-amount">{formatCurrency(currentMonthIncome)}</div>
          </div>
          <div className="balance-item">
            <div className="balance-label">今月の固定費</div>
            <div className="balance-amount" style={{ color: 'var(--danger-color)' }}>
              -{formatCurrency(currentMonthFixedCosts)}
            </div>
          </div>
          <div className="balance-item">
            <div className="balance-label">今月の支出</div>
            <div className="balance-amount" style={{ color: 'var(--danger-color)' }}>
              -{formatCurrency(currentMonthExpenses)}
            </div>
          </div>
          <div className="balance-divider"></div>
          <div className="balance-item">
            <div className="balance-label">今月の残高</div>
            <div className={`balance-amount ${remainingBalance >= 0 ? 'positive' : 'negative'}`}>
              {formatCurrency(remainingBalance)}
            </div>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">本日の支出</div>
            <div className="stat-value">{formatCurrency(todayExpenses)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">支出回数</div>
            <div className="stat-value">{expenses.filter(e => e.date.startsWith(currentMonth)).length}回</div>
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">最近の支出</div>
          {recentExpenses.length > 0 ? (
            <div className="recent-list">
              {recentExpenses.map((expense, index) => {
                const category = EXPENSE_CATEGORIES.find(c => c.id === expense.category);
                const paymentMethod = PAYMENT_METHODS.find(p => p.id === expense.paymentMethod);
                return (
                  <div key={index} className="list-item">
                    <div className="list-item-icon">{category?.icon}</div>
                    <div className="list-item-content">
                      <div className="list-item-title">{expense.description || category?.name}</div>
                      <div className="list-item-subtitle">
                        {formatDate(expense.date)} • {paymentMethod?.name}
                      </div>
                    </div>
                    <div className="list-item-amount">-{formatCurrency(expense.amount)}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">📊</div>
              <div className="empty-state-text">まだ支出がありません</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 支出入力
  function ExpenseInput() {
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('');
    const [description, setDescription] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [showRecentTemplates, setShowRecentTemplates] = useState(true);

    const recentExpenses = expenses
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);

    const handleQuickAmount = (quickAmount) => {
      setAmount(String(quickAmount));
    };

    const handleRecentTemplate = (expense) => {
      setAmount(String(expense.amount));
      setCategory(expense.category);
      setPaymentMethod(expense.paymentMethod);
      setDescription(expense.description || '');
      setShowRecentTemplates(false);
      showToast('テンプレートを適用しました');
    };

    const handleSubmit = () => {
      if (!amount || !category || !paymentMethod) {
        showToast('すべての項目を入力してください', 'error');
        return;
      }

      const newExpense = {
        id: Date.now(),
        amount: parseFloat(amount),
        category,
        paymentMethod,
        description,
        date
      };

      setExpenses([...expenses, newExpense]);
      
      // リセット
      setAmount('');
      setCategory('');
      setPaymentMethod('');
      setDescription('');
      setDate(new Date().toISOString().split('T')[0]);
      setShowRecentTemplates(true);
      
      showToast('支出を記録しました');
      setShowExpenseModal(false);
    };

    return (
      <div className="content">
        <div className="section-card">
          <div className="section-title">クイック入力</div>
          
          {showRecentTemplates && recentExpenses.length > 0 && (
            <>
              <div className="form-label">最近の支出からコピー</div>
              <div className="recent-list">
                {recentExpenses.map((expense, index) => {
                  const category = EXPENSE_CATEGORIES.find(c => c.id === expense.category);
                  const paymentMethod = PAYMENT_METHODS.find(p => p.id === expense.paymentMethod);
                  return (
                    <div
                      key={index}
                      className="recent-item"
                      onClick={() => handleRecentTemplate(expense)}
                    >
                      <span className="category-icon">{category?.icon}</span>
                      <div className="recent-item-info">
                        <div className="recent-item-category">
                          {expense.description || category?.name}
                        </div>
                        <div className="recent-item-amount">{formatCurrency(expense.amount)}</div>
                      </div>
                      <div className="recent-item-method">{paymentMethod?.name}</div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">カテゴリ *</label>
            <div className="category-grid">
              {EXPENSE_CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  className={`category-btn ${category === cat.id ? 'selected' : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  <span className="category-icon">{cat.icon}</span>
                  <span className="category-name">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">金額 *</label>
            <div className="quick-buttons">
              {QUICK_AMOUNTS.map(quickAmount => (
                <button
                  key={quickAmount}
                  className={`quick-btn ${amount === String(quickAmount) ? 'selected' : ''}`}
                  onClick={() => handleQuickAmount(quickAmount)}
                >
                  {formatCurrency(quickAmount)}
                </button>
              ))}
            </div>
            <input
              type="number"
              className="form-input"
              placeholder="金額を入力"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
            />
          </div>

          <div className="form-group">
            <label className="form-label">支払い方法 *</label>
            <div className="quick-buttons">
              {PAYMENT_METHODS.map(method => (
                <button
                  key={method.id}
                  className={`quick-btn ${paymentMethod === method.id ? 'selected' : ''}`}
                  onClick={() => setPaymentMethod(method.id)}
                >
                  {method.icon} {method.name}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">メモ</label>
            <input
              type="text"
              className="form-input"
              placeholder="詳細（任意）"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">日付</label>
            <input
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <button className="btn-primary" onClick={handleSubmit}>
            支出を記録
          </button>
        </div>
      </div>
    );
  }

  // 収入・固定費管理
  function IncomeManagement() {
    const [activeSubTab, setActiveSubTab] = useState('income');
    const [amount, setAmount] = useState('');
    const [description, setDescription] = useState('');
    const [month, setMonth] = useState(currentMonth);

    // 収入管理
    function IncomeSection() {
      const handleSubmit = () => {
        if (!amount) {
          showToast('金額を入力してください', 'error');
          return;
        }

        const newIncome = {
          id: Date.now(),
          amount: parseFloat(amount),
          description,
          month
        };

        setMonthlyIncome([...monthlyIncome, newIncome]);
        setAmount('');
        setDescription('');
        showToast('収入を記録しました');
      };

      const handleDelete = (id) => {
        setMonthlyIncome(monthlyIncome.filter(i => i.id !== id));
        showToast('収入を削除しました');
      };

      const currentIncomes = monthlyIncome.filter(i => i.month === month);

      return (
        <>
          <div className="section-card">
            <div className="section-title">収入を追加</div>
            
            <div className="form-group">
              <label className="form-label">対象月</label>
              <input
                type="month"
                className="form-input"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">金額 *</label>
              <input
                type="number"
                className="form-input"
                placeholder="収入額を入力"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
              />
            </div>

            <div className="form-group">
              <label className="form-label">説明</label>
              <input
                type="text"
                className="form-input"
                placeholder="給与、ボーナスなど"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <button className="btn-primary" onClick={handleSubmit}>
              収入を追加
            </button>
          </div>

          <div className="section-card">
            <div className="section-title">今月の収入</div>
            {currentIncomes.length > 0 ? (
              <div className="recent-list">
                {currentIncomes.map((income) => (
                  <div key={income.id} className="list-item">
                    <div className="list-item-icon">💰</div>
                    <div className="list-item-content">
                      <div className="list-item-title">{income.description || '収入'}</div>
                      <div className="list-item-subtitle">{income.month}</div>
                    </div>
                    <div className="list-item-amount" style={{ color: 'var(--success-color)' }}>
                      +{formatCurrency(income.amount)}
                    </div>
                    <div className="list-item-actions">
                      <button className="icon-btn" onClick={() => handleDelete(income.id)}>
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">💵</div>
                <div className="empty-state-text">今月の収入がまだ登録されていません</div>
              </div>
            )}
          </div>
        </>
      );
    }

    // 固定費管理
    function FixedCostSection() {
      const [fixedAmount, setFixedAmount] = useState('');
      const [fixedDescription, setFixedDescription] = useState('');
      const [isEditing, setIsEditing] = useState(false);
      const [editId, setEditId] = useState(null);

      const handleSubmit = () => {
        if (!fixedAmount || !fixedDescription) {
          showToast('すべての項目を入力してください', 'error');
          return;
        }

        if (isEditing) {
          setFixedCosts(fixedCosts.map(f => 
            f.id === editId 
              ? { ...f, amount: parseFloat(fixedAmount), description: fixedDescription }
              : f
          ));
          showToast('固定費を更新しました');
          setIsEditing(false);
          setEditId(null);
        } else {
          const newFixedCost = {
            id: Date.now(),
            amount: parseFloat(fixedAmount),
            description: fixedDescription,
            isActive: true
          };
          setFixedCosts([...fixedCosts, newFixedCost]);
          showToast('固定費を追加しました');
        }

        setFixedAmount('');
        setFixedDescription('');
      };

      const handleEdit = (fixedCost) => {
        setFixedAmount(String(fixedCost.amount));
        setFixedDescription(fixedCost.description);
        setIsEditing(true);
        setEditId(fixedCost.id);
      };

      const handleDelete = (id) => {
        setFixedCosts(fixedCosts.filter(f => f.id !== id));
        showToast('固定費を削除しました');
      };

      const toggleActive = (id) => {
        setFixedCosts(fixedCosts.map(f => 
          f.id === id ? { ...f, isActive: !f.isActive } : f
        ));
      };

      const activeCosts = fixedCosts.filter(f => f.isActive);
      const inactiveCosts = fixedCosts.filter(f => !f.isActive);

      return (
        <>
          <div className="section-card">
            <div className="section-title">{isEditing ? '固定費を編集' : '固定費を追加'}</div>
            
            <div className="form-group">
              <label className="form-label">項目名 *</label>
              <input
                type="text"
                className="form-input"
                placeholder="家賃、光熱費など"
                value={fixedDescription}
                onChange={(e) => setFixedDescription(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">金額 *</label>
              <input
                type="number"
                className="form-input"
                placeholder="月額料金を入力"
                value={fixedAmount}
                onChange={(e) => setFixedAmount(e.target.value)}
                inputMode="decimal"
              />
            </div>

            <button className="btn-primary" onClick={handleSubmit}>
              {isEditing ? '更新する' : '固定費を追加'}
            </button>
            {isEditing && (
              <button className="btn-secondary" onClick={() => {
                setIsEditing(false);
                setEditId(null);
                setFixedAmount('');
                setFixedDescription('');
              }}>
                キャンセル
              </button>
            )}
          </div>

          <div className="section-card">
            <div className="section-title">アクティブな固定費</div>
            {activeCosts.length > 0 ? (
              <div className="recent-list">
                {activeCosts.map((cost) => (
                  <div key={cost.id} className="list-item">
                    <div className="list-item-icon">📌</div>
                    <div className="list-item-content">
                      <div className="list-item-title">{cost.description}</div>
                      <div className="list-item-subtitle">毎月</div>
                    </div>
                    <div className="list-item-amount">{formatCurrency(cost.amount)}</div>
                    <div className="list-item-actions">
                      <button className="icon-btn" onClick={() => handleEdit(cost)}>
                        ✏️
                      </button>
                      <button className="icon-btn" onClick={() => toggleActive(cost.id)}>
                        ⏸️
                      </button>
                      <button className="icon-btn" onClick={() => handleDelete(cost.id)}>
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">📋</div>
                <div className="empty-state-text">固定費がまだ登録されていません</div>
              </div>
            )}
          </div>

          {inactiveCosts.length > 0 && (
            <div className="section-card">
              <div className="section-title">停止中の固定費</div>
              <div className="recent-list">
                {inactiveCosts.map((cost) => (
                  <div key={cost.id} className="list-item" style={{ opacity: 0.6 }}>
                    <div className="list-item-icon">⏸️</div>
                    <div className="list-item-content">
                      <div className="list-item-title">{cost.description}</div>
                      <div className="list-item-subtitle">停止中</div>
                    </div>
                    <div className="list-item-amount">{formatCurrency(cost.amount)}</div>
                    <div className="list-item-actions">
                      <button className="icon-btn" onClick={() => toggleActive(cost.id)}>
                        ▶️
                      </button>
                      <button className="icon-btn" onClick={() => handleDelete(cost.id)}>
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      );
    }

    return (
      <div className="content">
        <div className="nav-tabs" style={{ margin: '0 0 16px 0' }}>
          <button
            className={`nav-tab ${activeSubTab === 'income' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('income')}
          >
            💰 収入
          </button>
          <button
            className={`nav-tab ${activeSubTab === 'fixed' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('fixed')}
          >
            📌 固定費
          </button>
        </div>
        {activeSubTab === 'income' ? <IncomeSection /> : <FixedCostSection />}
      </div>
    );
  }

  // 設定
  function Settings() {
    const [assetAmount, setAssetAmount] = useState(String(totalAssets));
    const lastBackup = storage.get('lastBackupDate', null);
    const daysSinceBackup = lastBackup 
      ? Math.floor((Date.now() - new Date(lastBackup)) / (1000 * 60 * 60 * 24))
      : null;

    const handleUpdateAssets = () => {
      setTotalAssets(parseFloat(assetAmount) || 0);
      showToast('総財産を更新しました');
    };

    const handleExportData = () => {
      const data = {
        totalAssets,
        monthlyIncome,
        fixedCosts,
        expenses,
        exportDate: new Date().toISOString(),
        version: '1.0.0'
      };
      const dataStr = JSON.stringify(data, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `家計簿バックアップ_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      
      // バックアップ日時を保存
      storage.set('lastBackupDate', new Date().toISOString());
      showToast('データをエクスポートしました');
    };

    const handleQuickBackup = () => {
      handleExportData();
    };

    const handleImportData = (event) => {
      const file = event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          
          if (!confirm(`このバックアップファイルをインポートすると、現在のデータは上書きされます。\n\nエクスポート日時: ${new Date(data.exportDate).toLocaleString('ja-JP')}\n\n続行しますか？`)) {
            return;
          }
          
          setTotalAssets(data.totalAssets || 0);
          setMonthlyIncome(data.monthlyIncome || []);
          setFixedCosts(data.fixedCosts || []);
          setExpenses(data.expenses || []);
          showToast('データをインポートしました');
        } catch (error) {
          showToast('データの読み込みに失敗しました', 'error');
        }
      };
      reader.readAsText(file);
    };

    const handleClearAllData = () => {
      if (confirm('⚠️ すべてのデータを削除してもよろしいですか？\n\nこの操作は取り消せません。\n削除前にバックアップを取ることを強くお勧めします。')) {
        if (confirm('本当に削除しますか？最後の確認です。')) {
          setTotalAssets(0);
          setMonthlyIncome([]);
          setFixedCosts([]);
          setExpenses([]);
          localStorage.clear();
          showToast('すべてのデータを削除しました');
        }
      }
    };

    // データサイズの計算
    const calculateDataSize = () => {
      const data = { totalAssets, monthlyIncome, fixedCosts, expenses };
      const size = new Blob([JSON.stringify(data)]).size;
      return (size / 1024).toFixed(2); // KB
    };

    return (
      <div className="content">
        <div className="section-card">
          <div className="section-title">総財産の設定</div>
          
          <div className="form-group">
            <label className="form-label">現在の総財産</label>
            <input
              type="number"
              className="form-input"
              placeholder="総財産額を入力"
              value={assetAmount}
              onChange={(e) => setAssetAmount(e.target.value)}
              inputMode="decimal"
            />
          </div>

          <button className="btn-primary" onClick={handleUpdateAssets}>
            総財産を更新
          </button>
        </div>

        <div className="section-card">
          <div className="section-title">データバックアップ</div>
          
          {/* バックアップ状態 */}
          <div style={{
            padding: '16px',
            background: daysSinceBackup === null || daysSinceBackup > 30 
              ? 'var(--danger-color)' 
              : daysSinceBackup > 7 
              ? 'var(--warning-color)' 
              : 'var(--success-color)',
            color: 'white',
            borderRadius: '12px',
            marginBottom: '16px'
          }}>
            <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '4px' }}>
              バックアップ状態
            </div>
            <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
              {lastBackup 
                ? `最終: ${daysSinceBackup}日前`
                : 'まだバックアップがありません'
              }
            </div>
            {daysSinceBackup > 7 && (
              <div style={{ fontSize: '13px', marginTop: '8px', opacity: 0.9 }}>
                ⚠️ バックアップをお勧めします
              </div>
            )}
          </div>

          {/* データ情報 */}
          <div className="stats-grid" style={{ marginBottom: '16px' }}>
            <div className="stat-card">
              <div className="stat-label">収入記録</div>
              <div className="stat-value" style={{ fontSize: '24px' }}>
                {monthlyIncome.length}件
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">支出記録</div>
              <div className="stat-value" style={{ fontSize: '24px' }}>
                {expenses.length}件
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">固定費</div>
              <div className="stat-value" style={{ fontSize: '24px' }}>
                {fixedCosts.length}件
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">データサイズ</div>
              <div className="stat-value" style={{ fontSize: '24px' }}>
                {calculateDataSize()}KB
              </div>
            </div>
          </div>

          {/* バックアップボタン */}
          <button 
            className="btn-primary" 
            onClick={handleQuickBackup}
            style={{ marginBottom: '8px' }}
          >
            💾 今すぐバックアップ
          </button>
          
          <label className="btn-secondary" style={{ display: 'block', textAlign: 'center' }}>
            📥 バックアップから復元
            <input
              type="file"
              accept="application/json"
              onChange={handleImportData}
              style={{ display: 'none' }}
            />
          </label>

          {/* バックアップのヒント */}
          <div style={{
            marginTop: '16px',
            padding: '12px',
            background: 'var(--gray-1)',
            borderRadius: '10px',
            fontSize: '13px',
            lineHeight: '1.6',
            color: 'var(--text-secondary)'
          }}>
            <strong>💡 バックアップのヒント:</strong><br/>
            • 週に1回のバックアップを推奨<br/>
            • バックアップファイルはiCloudやDropboxに保存<br/>
            • 機種変更前は必ずバックアップを取得<br/>
            • 大量のデータ入力後もバックアップを推奨
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">データ管理</div>
          
          <button className="btn-danger" onClick={handleClearAllData}>
            🗑️ すべてのデータを削除
          </button>

          <div style={{
            marginTop: '12px',
            padding: '12px',
            background: 'rgba(255, 59, 48, 0.1)',
            borderRadius: '10px',
            fontSize: '13px',
            color: 'var(--danger-color)',
            lineHeight: '1.6'
          }}>
            <strong>⚠️ 警告:</strong> この操作は取り消せません。削除前に必ずバックアップを取得してください。
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">アプリ情報</div>
          <div style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
            <p><strong>バージョン:</strong> 1.0.1</p>
            <p><strong>最終更新:</strong> 2024年11月</p>
            <p style={{ marginTop: '12px' }}>
              <strong>新機能:</strong><br/>
              • 年収計算機能<br/>
              • 貯金シミュレーション<br/>
              • 節約アドバイス<br/>
              • 強化されたバックアップ管理
            </p>
            <p style={{ marginTop: '12px' }}>
              このアプリはオフラインでも動作するPWAです。
              ホーム画面に追加してご利用ください。
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 年収計算
  function AnnualIncomeCalculator() {
    const currentYear = new Date().getFullYear();
    const [selectedYear, setSelectedYear] = useState(currentYear);
    
    // 年間の月別データを取得
    const yearlyData = [];
    for (let month = 1; month <= 12; month++) {
      const monthStr = `${selectedYear}-${String(month).padStart(2, '0')}`;
      const income = monthlyIncome
        .filter(i => i.month === monthStr)
        .reduce((sum, i) => sum + i.amount, 0);
      const fixedCost = fixedCosts
        .filter(f => f.isActive)
        .reduce((sum, f) => sum + f.amount, 0);
      const expense = expenses
        .filter(e => e.date.startsWith(monthStr))
        .reduce((sum, e) => sum + e.amount, 0);
      
      yearlyData.push({
        month: month,
        monthStr: monthStr,
        income: income,
        fixedCost: fixedCost,
        expense: expense,
        balance: income - fixedCost - expense
      });
    }

    const totalAnnualIncome = yearlyData.reduce((sum, m) => sum + m.income, 0);
    const totalAnnualExpenses = yearlyData.reduce((sum, m) => sum + m.expense, 0);
    const totalAnnualFixed = yearlyData.reduce((sum, m) => sum + m.fixedCost, 0);
    const totalAnnualBalance = yearlyData.reduce((sum, m) => sum + m.balance, 0);
    const averageMonthlyIncome = totalAnnualIncome / 12;
    const averageMonthlyExpenses = (totalAnnualExpenses + totalAnnualFixed) / 12;

    // 過去3年分の年を生成
    const years = [currentYear, currentYear - 1, currentYear - 2];

    return (
      <div className="content">
        <div className="section-card">
          <div className="section-title">年収計算</div>
          
          <div className="form-group">
            <label className="form-label">対象年</label>
            <select
              className="form-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
            >
              {years.map(year => (
                <option key={year} value={year}>{year}年</option>
              ))}
            </select>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="stat-card" style={{ background: 'var(--primary-color)', color: 'white' }}>
              <div className="stat-label" style={{ color: 'rgba(255,255,255,0.9)' }}>年間総収入</div>
              <div className="stat-value" style={{ color: 'white', fontSize: '32px' }}>
                {formatCurrency(totalAnnualIncome)}
              </div>
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">月平均収入</div>
              <div className="stat-value" style={{ fontSize: '20px' }}>
                {formatCurrency(averageMonthlyIncome)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">月平均支出</div>
              <div className="stat-value" style={{ fontSize: '20px', color: 'var(--danger-color)' }}>
                {formatCurrency(averageMonthlyExpenses)}
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">年間収支</div>
            <div className="stat-value" style={{ 
              color: totalAnnualBalance >= 0 ? 'var(--success-color)' : 'var(--danger-color)' 
            }}>
              {totalAnnualBalance >= 0 ? '+' : ''}{formatCurrency(totalAnnualBalance)}
            </div>
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">月別明細</div>
          <div className="recent-list">
            {yearlyData.map((data) => (
              <div key={data.month} className="list-item">
                <div className="list-item-icon">{data.month}月</div>
                <div className="list-item-content">
                  <div className="list-item-title">
                    収入: {formatCurrency(data.income)}
                  </div>
                  <div className="list-item-subtitle">
                    支出: {formatCurrency(data.expense + data.fixedCost)}
                  </div>
                </div>
                <div className="list-item-amount" style={{
                  color: data.balance >= 0 ? 'var(--success-color)' : 'var(--danger-color)'
                }}>
                  {data.balance >= 0 ? '+' : ''}{formatCurrency(data.balance)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">年間サマリー</div>
          <div style={{ fontSize: '14px', lineHeight: '1.8', color: 'var(--text-secondary)' }}>
            <p><strong>総収入:</strong> {formatCurrency(totalAnnualIncome)}</p>
            <p><strong>総支出:</strong> {formatCurrency(totalAnnualExpenses)}</p>
            <p><strong>固定費:</strong> {formatCurrency(totalAnnualFixed)}</p>
            <p><strong>純利益:</strong> <span style={{
              color: totalAnnualBalance >= 0 ? 'var(--success-color)' : 'var(--danger-color)',
              fontWeight: 'bold'
            }}>{formatCurrency(totalAnnualBalance)}</span></p>
          </div>
        </div>
      </div>
    );
  }

  // AI分析機能
  function AIAnalysis() {
    const [pyodide, setPyodide] = useState(null);
    const [loading, setLoading] = useState(true);
    const [predictions, setPredictions] = useState(null);
    const [anomalies, setAnomalies] = useState([]);
    const [patterns, setPatterns] = useState(null);
    const [categoryPredictions, setCategoryPredictions] = useState({});

    // Pyodideの初期化
    useEffect(() => {
      const init = async () => {
        try {
          const py = await initPyodide();
          setPyodide(py);
          setLoading(false);
        } catch (error) {
          console.error('Pyodide initialization failed:', error);
          setLoading(false);
        }
      };
      init();
    }, []);

    // 支出予測（線形回帰）
    const predictNextMonthExpense = async () => {
      if (!pyodide || expenses.length < 3) return null;

      try {
        // 月別の支出データを集計
        const monthlyData = {};
        expenses.forEach(exp => {
          const month = exp.date.substring(0, 7); // YYYY-MM
          if (!monthlyData[month]) {
            monthlyData[month] = 0;
          }
          monthlyData[month] += exp.amount;
        });

        const months = Object.keys(monthlyData).sort();
        const amounts = months.map(m => monthlyData[m]);

        if (months.length < 3) return null;

        // Pythonコードで予測
        pyodide.globals.set('amounts', amounts);
        
        const code = `
import numpy as np
from sklearn.linear_model import LinearRegression

# データ準備
X = np.array(range(len(amounts))).reshape(-1, 1)
y = np.array(amounts)

# モデル訓練
model = LinearRegression()
model.fit(X, y)

# 次月予測
next_month = len(amounts)
prediction = model.predict([[next_month]])[0]

# 信頼区間の計算（簡易版）
residuals = y - model.predict(X)
std_error = np.std(residuals)

result = {
    'prediction': float(prediction),
    'lower_bound': float(prediction - 1.96 * std_error),
    'upper_bound': float(prediction + 1.96 * std_error),
    'trend': float(model.coef_[0]),
    'r2_score': float(model.score(X, y))
}
result
        `;

        const result = pyodide.runPython(code).toJs();
        return Object.fromEntries(result);
      } catch (error) {
        console.error('Prediction error:', error);
        return null;
      }
    };

    // 異常支出検出（統計的手法）
    const detectAnomalies = async () => {
      if (!pyodide || expenses.length < 10) return [];

      try {
        const amounts = expenses.map(e => e.amount);
        
        pyodide.globals.set('amounts', amounts);
        pyodide.globals.set('expenses_json', JSON.stringify(expenses));

        const code = `
import numpy as np
import json

amounts = np.array(amounts)
mean = np.mean(amounts)
std = np.std(amounts)

# 3シグマ法で異常検出
threshold = mean + 2.5 * std

expenses_data = json.loads(expenses_json)
anomalies = []

for i, expense in enumerate(expenses_data):
    if expense['amount'] > threshold:
        anomalies.append({
            'index': i,
            'amount': expense['amount'],
            'category': expense['category'],
            'date': expense['date'],
            'description': expense.get('description', ''),
            'z_score': float((expense['amount'] - mean) / std)
        })

anomalies
        `;

        const result = pyodide.runPython(code);
        return result.toJs();
      } catch (error) {
        console.error('Anomaly detection error:', error);
        return [];
      }
    };

    // 支出パターン分析
    const analyzePatterns = async () => {
      if (!pyodide || expenses.length < 10) return null;

      try {
        pyodide.globals.set('expenses_json', JSON.stringify(expenses));

        const code = `
import json
from collections import defaultdict
import numpy as np

expenses_data = json.loads(expenses_json)

# 曜日別分析
weekday_expenses = defaultdict(list)
category_amounts = defaultdict(list)
hour_expenses = defaultdict(list)

for expense in expenses_data:
    # カテゴリ別
    category_amounts[expense['category']].append(expense['amount'])
    
    # 日付から曜日を計算（簡易版）
    # 実際のデータでは日付パースが必要

# カテゴリ別統計
category_stats = {}
for category, amounts in category_amounts.items():
    if amounts:
        category_stats[category] = {
            'mean': float(np.mean(amounts)),
            'median': float(np.median(amounts)),
            'std': float(np.std(amounts)),
            'count': len(amounts),
            'total': float(np.sum(amounts))
        }

# 最も支出が多い時間帯を予測
result = {
    'category_stats': category_stats,
    'total_expenses': len(expenses_data),
    'average_expense': float(np.mean([e['amount'] for e in expenses_data])),
    'median_expense': float(np.median([e['amount'] for e in expenses_data]))
}

result
        `;

        const result = pyodide.runPython(code).toJs();
        return Object.fromEntries(result);
      } catch (error) {
        console.error('Pattern analysis error:', error);
        return null;
      }
    };

    // カテゴリ自動予測（最頻値ベース + 金額範囲）
    const predictCategory = async (amount, description = '') => {
      if (!pyodide || expenses.length < 10) return null;

      try {
        pyodide.globals.set('target_amount', amount);
        pyodide.globals.set('expenses_json', JSON.stringify(expenses));

        const code = `
import json
from collections import defaultdict
import numpy as np

expenses_data = json.loads(expenses_json)

# 金額範囲別のカテゴリ頻度を計算
category_by_amount = defaultdict(lambda: defaultdict(int))

# 金額を区間に分ける
def get_amount_range(amount):
    if amount < 500:
        return '0-500'
    elif amount < 1000:
        return '500-1000'
    elif amount < 3000:
        return '1000-3000'
    elif amount < 5000:
        return '3000-5000'
    else:
        return '5000+'

for expense in expenses_data:
    range_key = get_amount_range(expense['amount'])
    category_by_amount[range_key][expense['category']] += 1

# ターゲット金額の範囲を特定
target_range = get_amount_range(target_amount)

# 最も頻度の高いカテゴリを予測
if target_range in category_by_amount:
    category_counts = category_by_amount[target_range]
    if category_counts:
        predicted_category = max(category_counts.items(), key=lambda x: x[1])[0]
        confidence = category_counts[predicted_category] / sum(category_counts.values())
        
        result = {
            'category': predicted_category,
            'confidence': float(confidence),
            'alternatives': dict(sorted(category_counts.items(), key=lambda x: x[1], reverse=True)[:3])
        }
    else:
        result = None
else:
    result = None

result
        `;

        const result = pyodide.runPython(code);
        if (result && result.toJs) {
          return Object.fromEntries(result.toJs());
        }
        return null;
      } catch (error) {
        console.error('Category prediction error:', error);
        return null;
      }
    };

    // 分析実行
    const runAnalysis = async () => {
      if (!pyodide) return;
      
      setLoading(true);
      showToast('AI分析を実行中...', 'success');

      try {
        const [pred, anom, patt] = await Promise.all([
          predictNextMonthExpense(),
          detectAnomalies(),
          analyzePatterns()
        ]);

        setPredictions(pred);
        setAnomalies(anom || []);
        setPatterns(patt);
        
        showToast('AI分析完了！', 'success');
      } catch (error) {
        console.error('Analysis error:', error);
        showToast('分析に失敗しました', 'error');
      } finally {
        setLoading(false);
      }
    };

    // 初回分析
    useEffect(() => {
      if (pyodide && !loading && expenses.length >= 3) {
        runAnalysis();
      }
    }, [pyodide]);

    if (!pyodide) {
      return (
        <div className="content">
          <div className="section-card">
            <div className="loading">
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>🤖</div>
              <div>AIエンジンを初期化中...</div>
              <div style={{ fontSize: '13px', color: 'var(--text-tertiary)', marginTop: '8px' }}>
                初回は30秒ほどかかります
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (expenses.length < 3) {
      return (
        <div className="content">
          <div className="section-card">
            <div className="empty-state">
              <div className="empty-state-icon">📊</div>
              <div className="empty-state-text">
                AI分析には最低3件以上の支出データが必要です
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="content">
        {/* 支出予測 */}
        {predictions && (
          <div className="section-card">
            <div className="section-title">🔮 次月支出予測</div>
            
            <div style={{
              padding: '20px',
              background: 'linear-gradient(135deg, var(--primary-color), var(--secondary-color))',
              borderRadius: '16px',
              color: 'white',
              marginBottom: '16px'
            }}>
              <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '8px' }}>
                予測支出額
              </div>
              <div style={{ fontSize: '32px', fontWeight: 'bold', marginBottom: '12px' }}>
                {formatCurrency(predictions.prediction)}
              </div>
              <div style={{ fontSize: '13px', opacity: 0.9 }}>
                予測範囲: {formatCurrency(predictions.lower_bound)} 〜 {formatCurrency(predictions.upper_bound)}
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">トレンド</div>
                <div className="stat-value" style={{ 
                  fontSize: '20px',
                  color: predictions.trend > 0 ? 'var(--danger-color)' : 'var(--success-color)' 
                }}>
                  {predictions.trend > 0 ? '↗' : '↘'} {formatCurrency(Math.abs(predictions.trend))}/月
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">予測精度</div>
                <div className="stat-value" style={{ fontSize: '20px' }}>
                  {(predictions.r2_score * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            <div style={{
              padding: '12px',
              background: 'var(--gray-1)',
              borderRadius: '10px',
              fontSize: '13px',
              lineHeight: '1.6',
              marginTop: '12px'
            }}>
              <strong>💡 分析:</strong><br/>
              {predictions.trend > 0 ? (
                `支出が月に${formatCurrency(predictions.trend)}ずつ増加しています。支出の見直しをお勧めします。`
              ) : (
                `支出が月に${formatCurrency(Math.abs(predictions.trend))}ずつ減少しています。良い傾向です！`
              )}
            </div>
          </div>
        )}

        {/* 異常支出検出 */}
        {anomalies.length > 0 && (
          <div className="section-card">
            <div className="section-title">⚠️ 異常支出検出</div>
            <div style={{
              padding: '12px',
              background: 'rgba(255, 149, 0, 0.1)',
              borderRadius: '10px',
              marginBottom: '12px',
              fontSize: '14px',
              color: 'var(--warning-color)'
            }}>
              通常より大きな支出が{anomalies.length}件見つかりました
            </div>
            
            <div className="recent-list">
              {anomalies.slice(0, 5).map((anomaly, index) => {
                const category = EXPENSE_CATEGORIES.find(c => c.id === anomaly.category);
                return (
                  <div key={index} className="list-item" style={{
                    border: '2px solid var(--warning-color)',
                    borderRadius: '12px'
                  }}>
                    <div className="list-item-icon">{category?.icon}</div>
                    <div className="list-item-content">
                      <div className="list-item-title">
                        {anomaly.description || category?.name}
                      </div>
                      <div className="list-item-subtitle">
                        {formatDate(anomaly.date)} • 異常度: {anomaly.z_score.toFixed(1)}σ
                      </div>
                    </div>
                    <div className="list-item-amount" style={{ color: 'var(--danger-color)' }}>
                      {formatCurrency(anomaly.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* パターン分析 */}
        {patterns && patterns.category_stats && (
          <div className="section-card">
            <div className="section-title">📊 支出パターン分析</div>
            
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">平均支出</div>
                <div className="stat-value" style={{ fontSize: '20px' }}>
                  {formatCurrency(patterns.average_expense)}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">中央値</div>
                <div className="stat-value" style={{ fontSize: '20px' }}>
                  {formatCurrency(patterns.median_expense)}
                </div>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <div className="form-label">カテゴリ別統計</div>
              {Object.entries(patterns.category_stats || {})
                .sort((a, b) => b[1].total - a[1].total)
                .slice(0, 5)
                .map(([categoryId, stats]) => {
                  const category = EXPENSE_CATEGORIES.find(c => c.id === categoryId);
                  return (
                    <div key={categoryId} className="list-item" style={{ marginBottom: '8px' }}>
                      <div className="list-item-icon">{category?.icon}</div>
                      <div className="list-item-content">
                        <div className="list-item-title">{category?.name}</div>
                        <div className="list-item-subtitle">
                          平均: {formatCurrency(stats.mean)} • {stats.count}回
                        </div>
                      </div>
                      <div className="list-item-amount">
                        {formatCurrency(stats.total)}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        <div className="section-card">
          <button className="btn-primary" onClick={runAnalysis} disabled={loading}>
            {loading ? '分析中...' : '🔄 再分析'}
          </button>
          
          <div style={{
            marginTop: '16px',
            padding: '12px',
            background: 'var(--gray-1)',
            borderRadius: '10px',
            fontSize: '13px',
            lineHeight: '1.6'
          }}>
            <strong>🤖 AI分析について:</strong><br/>
            • scikit-learnによる機械学習<br/>
            • 線形回帰による支出予測<br/>
            • 統計的手法による異常検出<br/>
            • すべてブラウザ内で実行（データは外部送信されません）
          </div>
        </div>
      </div>
    );
  }

  // 貯金アドバイス
  function SavingsAdvice() {
    // カテゴリ別の月間支出を計算
    const currentMonthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));
    const categoryTotals = {};
    
    EXPENSE_CATEGORIES.forEach(cat => {
      categoryTotals[cat.id] = {
        name: cat.name,
        icon: cat.icon,
        total: currentMonthExpenses
          .filter(e => e.category === cat.id)
          .reduce((sum, e) => sum + e.amount, 0),
        count: currentMonthExpenses.filter(e => e.category === cat.id).length
      };
    });

    // 支出が多い順にソート
    const sortedCategories = Object.entries(categoryTotals)
      .map(([id, data]) => ({ id, ...data }))
      .filter(cat => cat.total > 0)
      .sort((a, b) => b.total - a.total);

    // シミュレーション設定
    const [reductionPercentage, setReductionPercentage] = useState(10);
    const [selectedCategories, setSelectedCategories] = useState(
      sortedCategories.slice(0, 2).map(c => c.id)
    );

    // 削減可能額の計算
    const calculateSavings = () => {
      const targetExpenses = currentMonthExpenses.filter(e => 
        selectedCategories.includes(e.category)
      );
      const targetTotal = targetExpenses.reduce((sum, e) => sum + e.amount, 0);
      const potentialSavings = targetTotal * (reductionPercentage / 100);
      return {
        targetTotal,
        potentialSavings,
        newMonthlyExpense: currentMonthExpenses - potentialSavings,
        yearlyProjection: potentialSavings * 12
      };
    };

    const savings = calculateSavings();
    const savingsRate = currentMonthIncome > 0 
      ? ((currentMonthIncome - currentMonthFixedCosts - currentMonthExpenses) / currentMonthIncome) * 100 
      : 0;

    const toggleCategory = (catId) => {
      if (selectedCategories.includes(catId)) {
        setSelectedCategories(selectedCategories.filter(id => id !== catId));
      } else {
        setSelectedCategories([...selectedCategories, catId]);
      }
    };

    // 貯金目標の提案
    const getSavingsGoals = () => {
      const monthly = currentMonthIncome - currentMonthFixedCosts - currentMonthExpenses;
      return [
        {
          name: '緊急資金',
          target: currentMonthIncome * 3,
          description: '3ヶ月分の生活費',
          months: monthly > 0 ? Math.ceil((currentMonthIncome * 3) / monthly) : 0
        },
        {
          name: '旅行資金',
          target: 300000,
          description: '国内旅行',
          months: monthly > 0 ? Math.ceil(300000 / monthly) : 0
        },
        {
          name: '大型家電',
          target: 150000,
          description: '冷蔵庫・洗濯機など',
          months: monthly > 0 ? Math.ceil(150000 / monthly) : 0
        }
      ];
    };

    const goals = getSavingsGoals();

    return (
      <div className="content">
        <div className="section-card">
          <div className="section-title">現在の貯金状況</div>
          
          <div className="stat-card" style={{ 
            background: savingsRate >= 20 ? 'var(--success-color)' : savingsRate >= 10 ? 'var(--warning-color)' : 'var(--danger-color)',
            color: 'white',
            marginBottom: '16px'
          }}>
            <div className="stat-label" style={{ color: 'rgba(255,255,255,0.9)' }}>貯蓄率</div>
            <div className="stat-value" style={{ color: 'white' }}>
              {savingsRate.toFixed(1)}%
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">月間余剰</div>
              <div className="stat-value" style={{ 
                fontSize: '20px',
                color: remainingBalance >= 0 ? 'var(--success-color)' : 'var(--danger-color)' 
              }}>
                {formatCurrency(remainingBalance)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">年間予測</div>
              <div className="stat-value" style={{ fontSize: '20px' }}>
                {formatCurrency(remainingBalance * 12)}
              </div>
            </div>
          </div>

          <div style={{ 
            padding: '12px', 
            background: 'var(--gray-1)', 
            borderRadius: '10px',
            marginTop: '12px',
            fontSize: '14px',
            lineHeight: '1.6'
          }}>
            <strong>💡 評価:</strong><br/>
            {savingsRate >= 20 && '素晴らしい！健全な貯蓄ができています。'}
            {savingsRate >= 10 && savingsRate < 20 && '良好です。もう少し節約の余地があります。'}
            {savingsRate >= 0 && savingsRate < 10 && '貯蓄率が低めです。支出の見直しをお勧めします。'}
            {savingsRate < 0 && '⚠️ 収入より支出が多い状態です。早急な改善が必要です。'}
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">貯金シミュレーション</div>
          
          <div className="form-group">
            <label className="form-label">節約カテゴリを選択</label>
            <div className="category-grid">
              {sortedCategories.map(cat => (
                <button
                  key={cat.id}
                  className={`category-btn ${selectedCategories.includes(cat.id) ? 'selected' : ''}`}
                  onClick={() => toggleCategory(cat.id)}
                >
                  <span className="category-icon">{cat.icon}</span>
                  <span className="category-name">{cat.name}</span>
                  <div style={{ fontSize: '10px', marginTop: '4px' }}>
                    {formatCurrency(cat.total)}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">削減率: {reductionPercentage}%</label>
            <input
              type="range"
              min="5"
              max="50"
              step="5"
              value={reductionPercentage}
              onChange={(e) => setReductionPercentage(parseInt(e.target.value))}
              style={{ width: '100%' }}
            />
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              fontSize: '12px',
              color: 'var(--text-tertiary)',
              marginTop: '4px'
            }}>
              <span>5%</span>
              <span>25%</span>
              <span>50%</span>
            </div>
          </div>

          {selectedCategories.length > 0 && (
            <div style={{ 
              padding: '16px', 
              background: 'var(--primary-color)',
              color: 'white',
              borderRadius: '12px',
              marginTop: '16px'
            }}>
              <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '8px' }}>
                選択したカテゴリを{reductionPercentage}%削減すると...
              </div>
              <div style={{ fontSize: '28px', fontWeight: 'bold', marginBottom: '12px' }}>
                月 {formatCurrency(savings.potentialSavings)} 節約
              </div>
              <div style={{ fontSize: '16px', opacity: 0.9 }}>
                年間で {formatCurrency(savings.yearlyProjection)} の貯金が可能！
              </div>
            </div>
          )}
        </div>

        <div className="section-card">
          <div className="section-title">カテゴリ別支出内訳</div>
          <div className="recent-list">
            {sortedCategories.map((cat) => {
              const percentage = currentMonthExpenses > 0 
                ? (cat.total / currentMonthExpenses) * 100 
                : 0;
              return (
                <div key={cat.id} className="list-item">
                  <div className="list-item-icon">{cat.icon}</div>
                  <div className="list-item-content">
                    <div className="list-item-title">{cat.name}</div>
                    <div className="list-item-subtitle">
                      {cat.count}回 • {percentage.toFixed(1)}%
                    </div>
                  </div>
                  <div className="list-item-amount">
                    {formatCurrency(cat.total)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="section-card">
          <div className="section-title">貯金目標シミュレーション</div>
          {goals.map((goal, index) => (
            <div key={index} className="list-item" style={{ marginBottom: '12px' }}>
              <div className="list-item-content">
                <div className="list-item-title">{goal.name}</div>
                <div className="list-item-subtitle">{goal.description}</div>
              </div>
              <div>
                <div className="list-item-amount">{formatCurrency(goal.target)}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', textAlign: 'right' }}>
                  {goal.months > 0 ? `約${goal.months}ヶ月` : '要改善'}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="section-card">
          <div className="section-title">💡 節約アドバイス</div>
          <div style={{ fontSize: '14px', lineHeight: '1.8', color: 'var(--text-secondary)' }}>
            {sortedCategories.length > 0 && (
              <>
                <p><strong>最も支出が多いカテゴリ:</strong></p>
                <p>🔴 {sortedCategories[0].name}: {formatCurrency(sortedCategories[0].total)}</p>
                
                {sortedCategories[0].id === 'food' && (
                  <p>💡 外食を週1回減らすだけで月5,000〜10,000円の節約に！</p>
                )}
                {sortedCategories[0].id === 'entertainment' && (
                  <p>💡 サブスクサービスの見直しで月3,000円以上節約できるかも。</p>
                )}
                {sortedCategories[0].id === 'shopping' && (
                  <p>💡 衝動買いを控え、本当に必要なものだけ購入しましょう。</p>
                )}
                
                <p style={{ marginTop: '12px' }}>
                  <strong>おすすめアクション:</strong><br/>
                  1. 毎日の支出を記録する習慣をつける<br/>
                  2. 週次で支出を振り返る<br/>
                  3. 月初に予算を設定する<br/>
                  4. クレジットカードの明細を確認する
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // レンダリング
  return (
    <>
      <div className="header">
        <h1>💰 家計簿</h1>
        <div className="header-date">
          {new Date().toLocaleDateString('ja-JP', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}
        </div>
      </div>

      <div className="nav-tabs">
        <button
          className={`nav-tab ${currentTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setCurrentTab('dashboard')}
        >
          📊 概要
        </button>
        <button
          className={`nav-tab ${currentTab === 'expense' ? 'active' : ''}`}
          onClick={() => setCurrentTab('expense')}
        >
          💸 支出
        </button>
        <button
          className={`nav-tab ${currentTab === 'income' ? 'active' : ''}`}
          onClick={() => setCurrentTab('income')}
        >
          💰 収入
        </button>
        <button
          className={`nav-tab ${currentTab === 'analysis' ? 'active' : ''}`}
          onClick={() => setCurrentTab('analysis')}
        >
          📈 分析
        </button>
        <button
          className={`nav-tab ${currentTab === 'settings' ? 'active' : ''}`}
          onClick={() => setCurrentTab('settings')}
        >
          ⚙️ 設定
        </button>
      </div>

      {currentTab === 'dashboard' && <Dashboard />}
      {currentTab === 'expense' && <ExpenseInput />}
      {currentTab === 'income' && <IncomeManagement />}
      {currentTab === 'fixed' && <FixedCostsManagement />}
      {currentTab === 'analysis' && (
        <>
          <div className="nav-tabs" style={{ margin: '0 16px 16px' }}>
            <button
              className={`nav-tab ${currentTab === 'analysis' && !showAnnualIncome && !showAIAnalysis ? 'active' : ''}`}
              onClick={() => { setCurrentTab('analysis'); setShowAnnualIncome(false); setShowAIAnalysis(false); }}
            >
              💡 貯金
            </button>
            <button
              className={`nav-tab ${showAnnualIncome ? 'active' : ''}`}
              onClick={() => { setCurrentTab('analysis'); setShowAnnualIncome(true); setShowAIAnalysis(false); }}
            >
              📊 年収
            </button>
            <button
              className={`nav-tab ${showAIAnalysis ? 'active' : ''}`}
              onClick={() => { setCurrentTab('analysis'); setShowAnnualIncome(false); setShowAIAnalysis(true); }}
            >
              🤖 AI分析
            </button>
          </div>
          {showAIAnalysis ? <AIAnalysis /> : showAnnualIncome ? <AnnualIncomeCalculator /> : <SavingsAdvice />}
        </>
      )}
      {currentTab === 'settings' && <Settings />}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}

// アプリをマウント
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
