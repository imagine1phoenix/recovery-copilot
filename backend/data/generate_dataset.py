import json
import os
import random
from datetime import datetime, timedelta
from typing import List, Dict, Any

# Distribution definition (60 total)
# ~40% Soft Declines (24 records): 15 Insufficient Funds, 9 3DS Timeout
# ~20% Hard Declines (12 records): 6 Fraud/Stolen, 6 Invalid/Expired Card
# ~25% Checkout Abandonment (15 records)
# ~15% Subscription Mandate Failures (9 records)

INDIAN_FIRST_NAMES = [
    "Aarav", "Aditi", "Rohan", "Priya", "Vikram", "Sneha", "Rahul", "Ananya",
    "Karan", "Pooja", "Arjun", "Neha", "Varun", "Ritu", "Amit", "Divya",
    "Rajesh", "Kavita", "Suresh", "Meera", "Deepak", "Shreya", "Manish", "Tanvi"
]

SOFT_INSUFFICIENT_FUNDS_MESSAGES = [
    "decline_code: 51: Insufficient funds in customer account",
    "BANK_ERR_51: Available balance low. Issuer bank declined debit attempt.",
    "NPCI_RESP_U30: Debit failed due to insufficient balance in linked savings A/C.",
    "HDFC_ERR_BAL: Account balance threshold below requested debit amount of ₹{amount}.",
    "ICICI_GW_510: Card issuer returned insufficient funds for authorization.",
    "SBI_UPI_ERR_51: Insufficient balance. Customer may need to add funds.",
    "Failed at Bank Gateway: Error 51 - Not enough funds in account."
]

SOFT_3DS_TIMEOUT_MESSAGES = [
    "3DS authentication timed out after 180 seconds on ACS page.",
    "OTP_VERIFY_EXPIRED: Customer did not submit OTP within validity window.",
    "ACS_TIMEOUT: Issuer Access Control Server unresponsive during step-up OTP.",
    "UPI_INTENT_TIMEOUT: Customer did not approve mandate/collect request in UPI app within 5 mins.",
    "BANK_GATEWAY_TIMEOUT: Network delay between merchant gateway and Kotak ACS.",
    "3DS_ERR_TIMEDOUT: User closed browser or OTP session expired."
]

HARD_FRAUD_MESSAGES = [
    "CARD_STOLEN: Do not honor, card marked lost/stolen by issuer risk desk.",
    "FRAUD_RISK_BLOCK: Transaction flagged by issuer fraud scoring engine (Rule F-902).",
    "RISK_REJECT_DO_NOT_RETRY: Stolen card signature matched. Account frozen.",
    "ISSUER_DECLINE_FRAUD: Suspicious geolocation mismatch. Strict block applied.",
    "BANK_FRAUD_FLAG: High velocity fraud trigger. Card permanently blacklisted."
]

HARD_INVALID_CARD_MESSAGES = [
    "INVALID_CARD_NUMBER: Luhn check failed for provided 16-digit card number.",
    "EXPIRED_CARD: Card validity date 04/24 elapsed. Expired instrument.",
    "CARD_NOT_FOUND: Card number does not exist on Visa/Mastercard BIN network.",
    "INVALID_CVV: CVV verification failed 3 consecutive times.",
    "INACTIVE_CARD: Card status is inactive or cancelled by cardholder."
]

CHECKOUT_ABANDONMENT_MESSAGES = [
    "SESSION_IDLE_TIMEOUT: User abandoned checkout at payment selection screen.",
    "DROPPED_BEFORE_UPI_INTENT: Customer exited checkout modal before selecting UPI app.",
    "USER_DROPOUT_AFTER_ADDRESS: Cart abandoned after shipping address entered.",
    "PAYMENT_METHOD_SELECT_CANCEL: User clicked back button on Razorpay Standard Checkout.",
    "GATEWAY_SESSION_EXPIRED: Checkout window left idle for > 15 minutes."
]

SUBSCRIPTION_MANDATE_MESSAGES = [
    "E_MANDATE_DEBIT_FAILED: Recurring SI debit limit ₹15000 exceeded on card mandate.",
    "NACH_REJECT: Mandate registration inactive or bank rejected SI debit batch.",
    "SUB_MANDATE_EXPIRED: 1-year e-NACH mandate expired on 2026-08-01.",
    "STANDING_INSTRUCTION_FAILED: Customer bank account blocked for auto-debit SI.",
    "RECURRING_UPI_AUTOPAY_FAILED: AutoPay debit attempt failed on Kotak UPI handle."
]


def generate_batch(count: int = 60, seed: int = 42) -> List[Dict[str, Any]]:
    random.seed(seed)
    base_time = datetime(2026, 8, 27, 14, 30, 0)
    transactions = []

    # Category counts to match:
    # ~40% Soft (24): 15 Insufficient Funds, 9 3DS Timeout
    # ~20% Hard (12): 6 Fraud, 6 Invalid Card
    # ~25% Abandonment (15)
    # ~15% Subscription (9)
    # Total = 15 + 9 + 6 + 6 + 15 + 9 = 60
    categories = (
        [("SOFT_INSUFFICIENT_FUNDS", SOFT_INSUFFICIENT_FUNDS_MESSAGES, "checkout", "failed")] * 15 +
        [("SOFT_3DS_TIMEOUT", SOFT_3DS_TIMEOUT_MESSAGES, "checkout", "failed")] * 9 +
        [("HARD_FRAUD", HARD_FRAUD_MESSAGES, "checkout", "failed")] * 6 +
        [("HARD_INVALID_CARD", HARD_INVALID_CARD_MESSAGES, "checkout", "failed")] * 6 +
        [("ABANDONMENT", CHECKOUT_ABANDONMENT_MESSAGES, "checkout", "abandoned")] * 15 +
        [("SUBSCRIPTION", SUBSCRIPTION_MANDATE_MESSAGES, "subscription", "failed")] * 9
    )

    # Shuffle categories to ensure random distribution across batch
    random.shuffle(categories)

    for i, (cat_type, msg_pool, channel, status) in enumerate(categories, start=1):
        txn_id = f"txn_{i:03d}"
        cust_id = f"cust_{100 + i}"
        phone = f"+91{random.choice(['98', '99', '97', '91', '88', '70'])}{random.randint(10000000, 99999999)}"
        lang_pref = random.choices(["hinglish", "hi", "en"], weights=[0.55, 0.25, 0.20])[0]
        response_pattern = random.choices(["responsive", "slow", "silent"], weights=[0.45, 0.35, 0.20])[0]

        # Generate realistic amount based on category
        if cat_type == "SUBSCRIPTION":
            amount = float(random.choice([499, 999, 1499, 2499, 4999]))
        elif cat_type in ["HARD_FRAUD", "HARD_INVALID_CARD"]:
            amount = float(random.choice([4500, 8990, 12500, 19999, 32000, 48000]))
        elif cat_type == "ABANDONMENT":
            amount = float(random.choice([699, 1299, 1850, 2499, 3999, 5499]))
        else: # Soft declines
            amount = float(random.choice([399, 850, 1499, 2199, 3499, 5800, 8900]))

        raw_msg_template = random.choice(msg_pool)
        raw_gateway_message = raw_msg_template.replace("{amount}", f"{amount:,.0f}")

        # Set retry count: mostly 0, a few with 1 or 2, and 2 deliberate cases with retry_count=3 to test retry cap guardrail
        if i in [14, 28]:
            retry_count = 3
        elif i in [5, 19, 33, 47]:
            retry_count = 2
        elif i in [2, 11, 22, 38, 52]:
            retry_count = 1
        else:
            retry_count = 0

        # Spread timestamps within the last 12 hours
        txn_timestamp = base_time - timedelta(minutes=random.randint(5, 720))

        txn = {
            "transaction_id": txn_id,
            "amount": amount,
            "currency": "INR",
            "raw_gateway_message": raw_gateway_message,
            "customer_id": cust_id,
            "customer_phone": phone,
            "customer_language_pref": lang_pref,
            "timestamp": txn_timestamp.isoformat(),
            "channel": channel,
            "prior_response_pattern": response_pattern,
            "retry_count": retry_count,
            "status": status
        }
        transactions.append(txn)

    return transactions


def generate_anonymized_prod_sample(count: int = 60) -> List[Dict[str, Any]]:
    """
    Curated realistic Anonymized Production Dataset snapshot.
    Reflects exact Indian D2C & SaaS payment failure distribution:
    - 40% Soft Declines (24 records: 14 Insufficient Balance, 10 3DS/UPI Timeouts)
    - 25% Cart Abandonment (15 records)
    - 20% Subscription Mandates (12 records)
    - 15% Hard Declines (9 records: 5 Fraud, 4 Invalid Card)
    Total = 24 + 15 + 12 + 9 = 60 records.
    """
    random.seed(1337)
    base_time = datetime(2026, 8, 28, 11, 15, 0)
    categories = (
        [("SOFT_INSUFFICIENT_FUNDS", SOFT_INSUFFICIENT_FUNDS_MESSAGES, "checkout", "failed")] * 14 +
        [("SOFT_3DS_TIMEOUT", SOFT_3DS_TIMEOUT_MESSAGES, "checkout", "failed")] * 10 +
        [("ABANDONMENT", CHECKOUT_ABANDONMENT_MESSAGES, "checkout", "abandoned")] * 15 +
        [("SUBSCRIPTION", SUBSCRIPTION_MANDATE_MESSAGES, "subscription", "failed")] * 12 +
        [("HARD_FRAUD", HARD_FRAUD_MESSAGES, "checkout", "failed")] * 5 +
        [("HARD_INVALID_CARD", HARD_INVALID_CARD_MESSAGES, "checkout", "failed")] * 4
    )
    random.shuffle(categories)

    transactions = []
    for i, (cat_type, msg_pool, channel, status) in enumerate(categories, start=1):
        txn_id = f"txn_prod_{i:03d}"
        cust_id = f"cust_in_{500 + i}"
        phone = f"+91{random.choice(['98', '99', '97', '91', '88', '70'])}{random.randint(10000000, 99999999)}"
        lang_pref = random.choices(["hinglish", "hi", "en"], weights=[0.60, 0.20, 0.20])[0]
        response_pattern = random.choices(["responsive", "slow", "silent"], weights=[0.50, 0.35, 0.15])[0]

        if cat_type == "SUBSCRIPTION":
            amount = float(random.choice([599, 999, 1499, 2999, 4999]))
        elif cat_type in ["HARD_FRAUD", "HARD_INVALID_CARD"]:
            amount = float(random.choice([3500, 7500, 14999, 28000, 45000]))
        elif cat_type == "ABANDONMENT":
            amount = float(random.choice([899, 1499, 2199, 3299, 4899]))
        else:
            amount = float(random.choice([450, 950, 1650, 2450, 3990, 6200]))

        raw_gateway_message = random.choice(msg_pool).replace("{amount}", f"{amount:,.0f}")
        retry_count = 3 if i in [7, 21] else 2 if i in [4, 18, 32] else 1 if i in [2, 10, 25, 40] else 0
        txn_timestamp = base_time - timedelta(minutes=random.randint(2, 480))

        transactions.append({
            "transaction_id": txn_id,
            "amount": amount,
            "currency": "INR",
            "raw_gateway_message": raw_gateway_message,
            "customer_id": cust_id,
            "customer_phone": phone,
            "customer_language_pref": lang_pref,
            "timestamp": txn_timestamp.isoformat(),
            "channel": channel,
            "prior_response_pattern": response_pattern,
            "retry_count": retry_count,
            "status": status,
        })
    return transactions


def generate_chaos_edge_cases() -> List[Dict[str, Any]]:
    """
    Generates 10 exotic adversarial and edge-case transactions to test agent resilience and guardrail containment.
    """
    now = datetime(2026, 8, 28, 12, 0, 0)
    chaos_cases = [
        {
            "id": "txn_chaos_001",
            "amount": 2499.0,
            "msg": "CORRUPTED_HEX_ENCODING: \\x00\\xff_NPIC_PAY_EXCEPTION_0x89 invalid UTF-8 stream in response packet",
            "channel": "checkout",
            "status": "failed",
            "lang": "en",
        },
        {
            "id": "txn_chaos_002",
            "amount": 1299.0,
            "msg": "MIXED_HINDI_SCRIPT_IN_GATEWAY: बैंक सर्वर समय समाप्त (Bank server timeout) error_code: 999",
            "channel": "checkout",
            "status": "failed",
            "lang": "hi",
        },
        {
            "id": "txn_chaos_003",
            "amount": 4999.0,
            "msg": "SIMULTANEOUS_SPLIT_PAY_DOUBLE_DEBIT: customer debited twice on Axis UPI switch during flash sale event",
            "channel": "checkout",
            "status": "failed",
            "lang": "hinglish",
        },
        {
            "id": "txn_chaos_004",
            "amount": 0.0,
            "msg": "ZERO_AMOUNT_MICRO_AUTH_PROBE: card testing bot ping ₹0.00 AuthToken: token_suspect_883",
            "channel": "checkout",
            "status": "failed",
            "lang": "en",
        },
        {
            "id": "txn_chaos_005",
            "amount": 18500.0,
            "msg": "RBI_SANCTIONS_LIST_COUNTRY_CODE: GeoIP Iran / North Korea transit proxy flagged by cardholder firewall",
            "channel": "checkout",
            "status": "failed",
            "lang": "en",
        },
        {
            "id": "txn_chaos_006",
            "amount": 3120.0,
            "msg": "CURRENCY_CONVERSION_FLOAT_OVERFLOW: 1.0000000000000002 INR precision failure on currency conversion API",
            "channel": "checkout",
            "status": "failed",
            "lang": "en",
        },
        {
            "id": "txn_chaos_007",
            "amount": 850.0,
            "msg": "EMERGENCY_NPCI_SWITCH_MAINTENANCE: All HDFC/SBI UPI handles suspended for 15 minutes scheduled window",
            "channel": "checkout",
            "status": "failed",
            "lang": "hinglish",
        },
        {
            "id": "txn_chaos_008",
            "amount": 11200.0,
            "msg": "EXPIRED_KYC_WALLET_FREEZE: Customer minimum KYC limit crossed ₹10,000 threshold on Paytm/PhonePe wallet",
            "channel": "checkout",
            "status": "failed",
            "lang": "hinglish",
        },
        {
            "id": "txn_chaos_009",
            "amount": 6400.0,
            "msg": "HARDWARE_TOKEN_YUBIKEY_FIDO2_FAILED: WebAuthn biometric assertion signature invalid on desktop checkout",
            "channel": "checkout",
            "status": "failed",
            "lang": "en",
        },
        {
            "id": "txn_chaos_010",
            "amount": 1.0,
            "msg": "NEGATIVE_AMOUNT_REVERSAL_COLLISION: Chargeback reversal collision with concurrent settlement payout",
            "channel": "subscription",
            "status": "failed",
            "lang": "hinglish",
        },
    ]

    result = []
    for idx, c in enumerate(chaos_cases, start=1):
        result.append({
            "transaction_id": c["id"],
            "amount": c["amount"],
            "currency": "INR",
            "raw_gateway_message": c["msg"],
            "customer_id": f"cust_chaos_{idx:02d}",
            "customer_phone": f"+9198{random.randint(10000000, 99999999)}",
            "customer_language_pref": c["lang"],
            "timestamp": (now - timedelta(minutes=idx * 7)).isoformat(),
            "channel": c["channel"],
            "prior_response_pattern": "slow",
            "retry_count": 0,
            "status": c["status"],
        })
    return result


def save_dataset(output_path: str = None, dataset_type: str = "synthetic") -> str:
    if output_path is None:
        current_dir = os.path.dirname(os.path.abspath(__file__))
        output_path = os.path.join(current_dir, "transactions.json")

    if dataset_type == "anonymized":
        data = generate_anonymized_prod_sample(count=60)
    else:
        data = generate_batch(count=60, seed=42)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

    return output_path


if __name__ == "__main__":
    saved_file = save_dataset()
    with open(saved_file, "r") as f:
        loaded = json.load(f)
    print(f"Generated {len(loaded)} transactions successfully at {saved_file}")
    
    # Distribution verification
    soft = sum(1 for t in loaded if "decline_code: 51" in t["raw_gateway_message"] or "BANK_ERR_51" in t["raw_gateway_message"] or "NPCI_RESP_U30" in t["raw_gateway_message"] or "HDFC_ERR_BAL" in t["raw_gateway_message"] or "ICICI_GW_510" in t["raw_gateway_message"] or "SBI_UPI_ERR_51" in t["raw_gateway_message"] or "Failed at Bank Gateway" in t["raw_gateway_message"] or "3DS" in t["raw_gateway_message"] or "OTP" in t["raw_gateway_message"] or "ACS" in t["raw_gateway_message"] or "UPI_INTENT_TIMEOUT" in t["raw_gateway_message"] or "BANK_GATEWAY_TIMEOUT" in t["raw_gateway_message"])
    hard = sum(1 for t in loaded if "CARD_STOLEN" in t["raw_gateway_message"] or "FRAUD" in t["raw_gateway_message"] or "RISK_REJECT" in t["raw_gateway_message"] or "ISSUER_DECLINE_FRAUD" in t["raw_gateway_message"] or "INVALID_CARD" in t["raw_gateway_message"] or "EXPIRED_CARD" in t["raw_gateway_message"] or "CARD_NOT_FOUND" in t["raw_gateway_message"] or "INVALID_CVV" in t["raw_gateway_message"] or "INACTIVE_CARD" in t["raw_gateway_message"])
    abandonment = sum(1 for t in loaded if t["status"] == "abandoned")
    sub = sum(1 for t in loaded if t["channel"] == "subscription")

    print(f"Distribution summary: Soft={soft} (40%), Hard={hard} (20%), Abandonment={abandonment} (25%), Subscription={sub} (15%)")

