from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
from mlxtend.frequent_patterns import apriori, association_rules
from mlxtend.preprocessing import TransactionEncoder
from datetime import datetime, timedelta
import os

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend communication

# Global variables to store data
transactions_df = None
expiry_df = None
healthy_map_df = None
association_rules_df = None

def load_datasets():
    """Load all CSV datasets"""
    global transactions_df, expiry_df, healthy_map_df
    
    try:
        # Load transaction data (g.csv)
        transactions_df = pd.read_csv('g.csv')
        print("✓ Loaded g.csv")
        print(f"  → {len(transactions_df)} transactions found")
        
        # Load expiry data
        expiry_df = pd.read_csv('expiry_dataset.csv')
        expiry_df['purchase_date'] = pd.to_datetime(expiry_df['purchase_date'])
        print("✓ Loaded expiry_dataset.csv")
        print(f"  → {len(expiry_df)} items with expiry data")
        
        # Load healthy mapping
        healthy_map_df = pd.read_csv('healthy_map.csv')
        print("✓ Loaded healthy_map.csv")
        print(f"  → {len(healthy_map_df)} healthy alternatives available")
        
        return True
    except Exception as e:
        print(f"✗ Error loading datasets: {e}")
        return False

def generate_association_rules():
    """Generate association rules using Apriori algorithm"""
    global association_rules_df, transactions_df
    
    try:
        print("\n" + "="*50)
        print("GENERATING ASSOCIATION RULES")
        print("="*50)
        
        # Convert transaction data to list of lists
        transactions = []
        for _, row in transactions_df.iterrows():
            # Get all columns except transaction_id
            transaction = []
            for col in transactions_df.columns:
                if col.lower() != 'transaction_id' and col.lower() != 'transaction id':
                    item = row[col]
                    if pd.notna(item) and str(item).strip() and str(item).strip().lower() != 'nan':
                        transaction.append(str(item).strip().lower())
            
            if len(transaction) > 0:  # Keep all transactions with at least 1 item
                transactions.append(transaction)
        
        print(f"\n✓ Processed {len(transactions)} valid transactions")
        
        # Show sample transactions
        print("\n📊 Sample Transactions:")
        for i, trans in enumerate(transactions[:5]):
            print(f"   {i+1}. {trans}")
        
        # Use TransactionEncoder to convert to one-hot encoded DataFrame
        te = TransactionEncoder()
        te_ary = te.fit(transactions).transform(transactions)
        df_encoded = pd.DataFrame(te_ary, columns=te.columns_)
        
        print(f"\n✓ Created one-hot encoded matrix")
        print(f"  → {df_encoded.shape[0]} transactions x {df_encoded.shape[1]} unique items")
        
        # Show item frequencies
        print("\n📈 Top 10 Most Frequent Items:")
        item_freq = df_encoded.sum().sort_values(ascending=False).head(10)
        for item, count in item_freq.items():
            percentage = (count / len(df_encoded)) * 100
            print(f"   • {item}: {int(count)} times ({percentage:.1f}%)")
        
        # Generate frequent itemsets with minimum support
        # Adjust support based on dataset size
        if len(transactions) > 1000:
            min_support = 0.01  # 1% for large datasets
        elif len(transactions) > 100:
            min_support = 0.05  # 5% for medium datasets
        else:
            min_support = 0.15  # 15% for small datasets
            
        print(f"\n⚙️  Running Apriori with min_support={min_support} ({min_support*100}%)")
        print(f"   (At least {int(min_support * len(transactions))} transactions must contain the itemset)")
        frequent_itemsets = apriori(df_encoded, min_support=min_support, use_colnames=True)
        
        print(f"✓ Found {len(frequent_itemsets)} frequent itemsets")
        
        if len(frequent_itemsets) > 0:
            print("\n📊 Frequent Itemsets Found:")
            # Show itemsets by size
            itemset_sizes = frequent_itemsets['itemsets'].apply(len).value_counts().sort_index()
            for size, count in itemset_sizes.items():
                print(f"   • Size {size}: {count} itemsets")
            
            # Show some examples
            if len(frequent_itemsets) <= 20:
                print("\n   Examples:")
                for idx, row in frequent_itemsets.iterrows():
                    items = ', '.join(list(row['itemsets']))
                    support = row['support'] * 100
                    print(f"   - [{items}] (support: {support:.2f}%)")
        
        # Generate association rules
        if len(frequent_itemsets) > 0:
            min_confidence = 0.3  # Lowered to 0.3 for more rules
            print(f"⚙️  Generating rules with min_confidence={min_confidence} ({min_confidence*100}%)")
            
            association_rules_df = association_rules(
                frequent_itemsets, 
                metric="confidence", 
                min_threshold=min_confidence
            )
            
            print(f"\n✅ Successfully generated {len(association_rules_df)} association rules")
            
            if len(association_rules_df) > 0:
                print("\n📋 Sample Association Rules (Top 15):")
                print("-" * 80)
                # Sort by lift (most interesting rules first)
                top_rules = association_rules_df.sort_values('lift', ascending=False).head(15)
                for i, rule in top_rules.iterrows():
                    antecedents = ', '.join(list(rule['antecedents']))
                    consequents = ', '.join(list(rule['consequents']))
                    conf = rule['confidence'] * 100
                    lift = rule['lift']
                    supp = rule['support'] * 100
                    print(f"   {i+1}. [{antecedents}] → [{consequents}]")
                    print(f"      Confidence: {conf:.1f}%, Lift: {lift:.2f}, Support: {supp:.2f}%")
                print("-" * 80)
                print(f"\n💡 Total rules generated: {len(association_rules_df)}")
                print(f"   (Showing top 15 by lift - these are the most interesting patterns)")
            else:
                print("\n⚠️  No association rules met the confidence threshold")
                print(f"   Try lowering min_confidence below {min_confidence}")
        else:
            association_rules_df = pd.DataFrame()
            print("⚠️  No frequent itemsets found with current support threshold")
            print("   Try lowering min_support or adding more transaction data")
        
        print("\n" + "="*50)
        return True
        
    except Exception as e:
        print(f"\n✗ Error generating rules: {e}")
        association_rules_df = pd.DataFrame()
        return False

@app.route('/predict_items', methods=['POST'])
def predict_items():
    """Predict missing items based on cart contents"""
    try:
        data = request.json
        cart_items = [item.strip().lower() for item in data.get('cart', [])]
        
        print(f"\n🔍 Prediction request for cart: {cart_items}")
        
        if not cart_items or association_rules_df is None or len(association_rules_df) == 0:
            print("   → No recommendations (empty cart or no rules)")
            return jsonify({'recommendations': []})
        
        recommendations = set()
        
        # Find rules where antecedents match cart items
        for _, rule in association_rules_df.iterrows():
            antecedents = set(rule['antecedents'])
            consequents = set(rule['consequents'])
            
            # If any cart item is in antecedents, recommend consequents
            if antecedents.intersection(set(cart_items)):
                # Don't recommend items already in cart
                new_items = consequents - set(cart_items)
                recommendations.update(new_items)
        
        print(f"   → Found {len(recommendations)} recommendations: {list(recommendations)[:5]}")
        
        return jsonify({
            'recommendations': list(recommendations)[:10],  # Limit to top 10
            'count': len(recommendations)
        })
        
    except Exception as e:
        print(f"   ✗ Error: {e}")
        return jsonify({'error': str(e), 'recommendations': []}), 500

@app.route('/healthy_alternatives', methods=['POST'])
def healthy_alternatives():
    """Get healthier alternatives for cart items"""
    try:
        data = request.json
        cart_items = [item.strip().lower() for item in data.get('cart', [])]
        
        print(f"\n🥗 Health check for cart: {cart_items}")
        
        if not cart_items or healthy_map_df is None:
            return jsonify({'alternatives': []})
        
        alternatives = []
        
        # Create a dictionary for faster lookup
        healthy_dict = dict(zip(
            healthy_map_df['item'].str.lower().str.strip(),
            healthy_map_df['healthy_alternative'].str.strip()
        ))
        
        for cart_item in cart_items:
            # Check for exact match
            if cart_item in healthy_dict:
                alternatives.append({
                    'original': cart_item,
                    'alternative': healthy_dict[cart_item]
                })
            else:
                # Check for partial match
                for unhealthy, healthy in healthy_dict.items():
                    if unhealthy in cart_item or cart_item in unhealthy:
                        alternatives.append({
                            'original': cart_item,
                            'alternative': healthy
                        })
                        break
        
        print(f"   → Found {len(alternatives)} healthier alternatives")
        
        return jsonify({
            'alternatives': alternatives,
            'count': len(alternatives)
        })
        
    except Exception as e:
        print(f"   ✗ Error: {e}")
        return jsonify({'error': str(e), 'alternatives': []}), 500

@app.route('/expiry_reminders', methods=['GET'])
def expiry_reminders():
    """Get items expiring soon (within 3 days)"""
    try:
        if expiry_df is None:
            return jsonify({'reminders': []})
        
        today = datetime.now()
        reminders = []
        
        for _, row in expiry_df.iterrows():
            purchase_date = row['purchase_date']
            expiry_days = int(row['expiry_days'])
            item_name = str(row['item']).strip().lower()
            
            # Calculate expiry date
            expiry_date = purchase_date + timedelta(days=expiry_days)
            days_until_expiry = (expiry_date - today).days
            
            # Only include items expiring within 3 days
            if 0 <= days_until_expiry <= 3:
                reminders.append({
                    'item': item_name,
                    'days_until_expiry': days_until_expiry,
                    'expiry_date': expiry_date.strftime('%Y-%m-%d')
                })
        
        # Sort by days until expiry (most urgent first)
        reminders.sort(key=lambda x: x['days_until_expiry'])
        
        return jsonify({
            'reminders': reminders,
            'count': len(reminders)
        })
        
    except Exception as e:
        print(f"   ✗ Error: {e}")
        return jsonify({'error': str(e), 'reminders': []}), 500

@app.route('/update_cart', methods=['POST'])
def update_cart():
    """Get all predictions for current cart"""
    try:
        data = request.json
        cart_items = data.get('cart', [])
        
        # Get predictions
        predictions_response = predict_items()
        predictions_data = predictions_response.get_json()
        
        # Get healthy alternatives
        alternatives_response = healthy_alternatives()
        alternatives_data = alternatives_response.get_json()
        
        # Get expiry reminders
        reminders_response = expiry_reminders()
        reminders_data = reminders_response.get_json()
        
        return jsonify({
            'cart': cart_items,
            'recommendations': predictions_data.get('recommendations', []),
            'alternatives': alternatives_data.get('alternatives', []),
            'reminders': reminders_data.get('reminders', [])
        })
        
    except Exception as e:
        print(f"   ✗ Error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    rules_count = len(association_rules_df) if association_rules_df is not None else 0
    
    status = {
        'status': 'healthy',
        'datasets_loaded': all([
            transactions_df is not None,
            expiry_df is not None,
            healthy_map_df is not None
        ]),
        'rules_generated': rules_count > 0,
        'rules_count': rules_count,
        'transactions_count': len(transactions_df) if transactions_df is not None else 0
    }
    
    print(f"\n💚 Health check: {status}")
    return jsonify(status)

@app.route('/', methods=['GET'])
def home():
    """Home endpoint"""
    return jsonify({
        'message': 'Smart Grocery Assistant API',
        'version': '1.0',
        'status': 'running',
        'endpoints': {
            'POST /predict_items': 'Get item recommendations based on cart',
            'POST /healthy_alternatives': 'Get healthy alternatives for cart items',
            'GET /expiry_reminders': 'Get items expiring within 3 days',
            'POST /update_cart': 'Get all predictions at once',
            'GET /health': 'Check API health status'
        }
    })

if __name__ == '__main__':
    print("\n" + "="*60)
    print(" "*15 + "SMART GROCERY ASSISTANT")
    print(" "*20 + "Backend API v1.0")
    print("="*60)
    
    # Load datasets
    print("\n📁 LOADING DATASETS...")
    print("-"*60)
    if load_datasets():
        print("\n✅ All datasets loaded successfully!\n")
        
        # Generate association rules
        if generate_association_rules():
            print("\n✅ System ready to generate recommendations!")
        else:
            print("\n⚠️  Warning: Could not generate association rules")
            print("   The system will work but won't provide recommendations")
    else:
        print("\n❌ Warning: Some datasets failed to load")
        print("   Please check that CSV files are in the backend folder")
    
    print("\n" + "="*60)
    print("🚀 Starting Flask server...")
    print("   URL: http://localhost:5000")
    print("   Press CTRL+C to stop")
    print("="*60 + "\n")
    
    app.run(debug=True, host='0.0.0.0', port=5000)