from app.engine import analyse, reconcile

def test_exact_quote_and_missing():
    r=analyse("Build a modern e-commerce website with payment and user login. Deliver it ASAP.")
    assert any(i["quote"]=="modern" and i["label"]=="Unclear" for i in r["items"])
    assert any(i["label"]=="Missing" and i["text"]=="Payment gateway" for i in r["items"])
    assert all(not i["quote"] or i["quote"] in r["text"] for i in r["items"])

def test_reconcile_flags_addition():
    r=analyse("Build a website. Budget ₹50,000.")
    out=reconcile(r,"Also add an admin dashboard.")
    assert any("New request in reply" in i["text"] for i in out["items"])
