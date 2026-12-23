# Going live with real payments

**Real payments are off.** Nothing in this repository turns them on. This is a checklist, not legal advice: where it says "check", someone responsible has to find the answer and write it down here.

Every box must be ticked before `PAYMENTS_MODE=live`.

## 1. Who is responsible

- [ ] Write down who sells the gems: name, address, contact. This person or company signs the contracts, answers complaints and pays the tax.
- [ ] Write down who owns the Stripe account.
- [ ] If that person is under 18: Stripe wants a parent or legal guardian as the account owner before it accepts charges or pays out ([Stripe on age](https://support.stripe.com/questions/age-requirement-to-create-a-stripe-account)). The guardian is then responsible for the account. Talk this through with them first.
- [ ] Agree in writing how money, costs and refunds are shared between everyone who works on the game.
- [ ] Two people can get into Stripe, Vercel and the database, each with their own login and two-factor sign-in.

## 2. Hosting

- [ ] Move the Vercel project to a paid plan. The free Hobby plan is for personal, non-commercial use only ([Vercel terms](https://vercel.com/legal/terms)).
- [ ] The live site has its **own database**. Previews and tests use a different one.
- [ ] Backups are on, and restoring one has been tried once.
- [ ] Someone gets a message when `/api/pay/stripe` fails or a purchase has a `problem`.

## 3. Tax and accounting

- [ ] Check whether the sales count as self-employed income and must be registered, also for a minor.
- [ ] Check VAT in Switzerland and in every country where the game is sold. For digital goods, the buyer's country often decides, sometimes from the first sale.
- [ ] Check what a receipt must show and turn on receipts in Stripe.
- [ ] Decide who does the books and how long records are kept. The game keeps purchase records without a link to the player after an account is deleted. Check that this is right.

## 4. Texts

`js/brawl/legal.js` holds three **placeholders**. They were left empty on purpose. The server refuses to start in live mode while one is missing.

- [ ] Terms of sale
- [ ] Refunds, including the right of withdrawal and what happens to gems that are already spent
- [ ] Privacy: which data the game and Stripe store, where and for how long
- [ ] Imprint with the seller's name and address, if required
- [ ] Have all of them checked by someone who knows the law. Do not copy them from another game.

## 5. Protecting minors

- [ ] Decide the minimum age for buying gems, and how a parent agrees.
- [ ] Check whether a purchase by a minor without consent can be reversed, and have a simple way to do it.
- [ ] Decide on a spending limit per month. **The game has none yet.**
- [ ] Get an age rating. The game is gory. Switzerland has a youth protection law for films and video games with age labels and age checks ([BSV](https://www.bsv.admin.ch/de/jugendschutz-in-den-bereichen-film-und-videospiele-jsfvg)). Check what it requires here.

## 6. Rules in the countries where the game is sold

- [ ] List the countries. Block all others in Stripe.
- [ ] EU: consumer authorities published principles for in-game currencies in 2025 ([summary](https://www.reedsmith.com/articles/qas-on-the-eu-consumer-protection-authorities-joint-guidance-paper/)). They ask for the price of items **in real money** next to the price in gems, among other things. **The shop only shows gems today.** Check this before selling there.
- [ ] Random rewards: slot spins cost coins only, and gems can't be exchanged for coins. Check that this is enough in each country, since some have strict rules on loot boxes.
- [ ] Check that prices shown in the game include all taxes.

## 7. Try it in test mode

1. Create a Stripe account and stay in test mode. Copy the test secret key.
2. Add a webhook to `<address>/api/pay/stripe` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `refund.created`, `refund.updated`, `refund.failed`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`. Copy its signing secret.
3. Set `PAYMENTS_MODE=test`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` as environment variables. Never put them in a file in the repository or in a chat.
4. Test mode refuses to run on the Vercel production site, and never credits gems in a database that the live site has used. If you copy the live database for tests, delete the row `database = live` from the table `fact` **in the copy**.

- [ ] Paid, cancelled and declined, with Stripe's published test cards
- [ ] A payment that is confirmed later
- [ ] Full and partial refund, before and after the gems are spent
- [ ] A dispute, won and lost
- [ ] The same webhook sent again from the Stripe dashboard: gems arrive once

So far this was only tested with a stand-in for Stripe and correctly signed messages, not with Stripe itself.

## 8. Switching on

- [ ] Everything above is ticked, and the people from section 1 have agreed.
- [ ] Live key and live webhook secret are set in the production environment only.
- [ ] `PAYMENTS_MODE=live` **and** `PAYMENTS_LIVE=yes`. The server does not start with test keys or missing texts.
- [ ] Buy the smallest pack once, check the gems, refund it, check that they are gone.
- [ ] To stop at any time: set `PAYMENTS_MODE=off` and redeploy. Webhooks then get an error, and Stripe sends them again later for a limited time. Refund open payments in Stripe.
