# SFA invoice robot (runs on the shop Mac)

Every day at **4:00 pm** this robot starts, does the job below, closes its browser and **ends completely** (about 20–60 seconds). Nothing runs in the background between runs; macOS only remembers to start it again the next day at 4 pm. If the SFA site hangs, it stops itself after 10 minutes.

Each run:

1. logs in to the **KCL SFA** site (`http://kclsfa.acl.lk:8796`) with the username and password saved in the Mac's **Keychain**,
2. opens **Inventory Management > Confirm Received Stock** and reads the invoices of the **last 7 days** (invoice number, item code, item, quantity),
3. sends them to the POS: they appear in **Invoices** as **not received**, with prices and discounts taken from your last invoice for that item (or the product's price and discount). Invoices already in the POS are skipped.

You press **Receive** in the POS when the goods arrive. The robot **only reads** the SFA site: it never ticks a confirmation box or presses Save there.

It runs on the Mac (not on GitHub or Google) because the SFA site only answers computers in Sri Lanka.

## Install / change the password / change the time

In **Terminal**:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/VenukaMahanama/POS/main/robot/setup.sh)
```

It asks for the **SFA username and password** and checks them on the SFA site straight away (saved only in the Keychain),
then asks for a **POS Admin login once** so the robot can register its own key with the POS (nothing to copy or paste; the POS password is not saved),
schedules the daily run and does a first run.
A different time: `POS_ROBOT_HOUR=17 bash <(curl -fsSL …/robot/setup.sh)`.

## Everyday

| I want to | Do |
|---|---|
| See what it did | open `~/pos-robot/robot.log` |
| Run it now | `node ~/pos-robot/sfa-robot.mjs` |
| See what it would add, without sending | `node ~/pos-robot/sfa-robot.mjs --dry-run` |
| Look further back | `node ~/pos-robot/sfa-robot.mjs --days 30` |
| Stop it | `launchctl bootout gui/$(id -u)/lk.ceylonvolt.pos-sfa-robot` |

If the SFA site refuses the login, the robot saves a picture of the page in `~/pos-robot/login-error.png`.
A Mac notification tells you when new invoices were added, or when something went wrong (for example a changed SFA password: run the setup again).
The Mac must be on and online; if it is asleep at 4 pm, the robot runs when it wakes up.

## Items without a price

If an item has never been on an invoice in the POS and is not in Products, it is added with price 0 and the invoice notes say so.
Open the invoice in POS > Invoices and correct the price before pressing **Receive** (unknown items become new products when received).
