// What the website showed on 11 Dec 2026, when the pricing canvases and banner moved to the sheet: shown
// until the sheet has been read once (and in previews), in the sheet's own shape.

import { parseContent } from './content'

const PRICES = [
  ["Website section", "Group heading", "Title", "Line 1", "Line 2", "Button", "Button link", "Sale line 1", "Sale line 2", "Sale link", "Sale starts", "Sale ends", "Note under the group", "Hide"],
  ["Park Slope classes", "", "Intro offer", "3 classes for $75", "*(Expires in 8 weeks)*", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/1dGVLpw1NeAd1a45qKeQ", "", "", "", "", "", "", false],
  ["Park Slope classes", "", "Single drop in", "$44/class", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/Pa14QNAM6Y4ITW46Thy0", "", "", "", "", "", "", false],
  ["Park Slope classes", "Packs", "", "5 classes", "$42/class", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/zVJ4FMTcPgfJviX5KaOb", "", "", "", "", "", "*All packs expire in 6 months*", false],
  ["Park Slope classes", "Packs", "", "10 classes", "$40/class", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/OTIW8HxpINF1CAcmUiqZ", "", "", "", "", "", "", false],
  ["Park Slope classes", "Packs", "", "20 classes", "$38/class", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/wTw9TPNFXnRY8Ccu0e3B", "", "", "", "", "", "", false],
  ["Park Slope classes", "Monthly", "", "4x/month", "$40/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/WreU8y7MBDs3lbAS1m4G", "", "", "", "", "", "", false],
  ["Park Slope classes", "Monthly", "", "8x/month", "$38/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/lINvyYKOfMX2cCdH3yNG", "", "", "", "", "", "", false],
  ["Park Slope classes", "Monthly", "", "12x/month", "$36/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/5WDtprF9OmNiXNWi2aPD", "", "", "", "", "", "", false],
  ["Park Slope classes", "Monthly", "", "16x/month", "$34/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/aftqa2zp0WzqnLRTmbnz", "", "", "", "", "", "", false],
  ["UWS classes", "", "Intro offer", "3 classes for $75", "*(Expires in 8 weeks)*", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/z8C2Jil0gx6TCpqQA4zq", "", "", "", "", "", "", false],
  ["UWS classes", "", "Single drop in", "$44/class", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/ufVceeSbyEDsM4YLZq4f", "", "", "", "", "", "", false],
  ["UWS classes", "Packs", "", "5 classes", "$42/class", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/LKsayTNH5TUQjVnZ6aBc", "", "", "", "", "", "*All packs expire in 6 months*", false],
  ["UWS classes", "Packs", "", "10 classes", "$40/class", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/bswXqpXDdxwCubipeDLh", "", "", "", "", "", "", false],
  ["UWS classes", "Packs", "", "20 classes", "$38/class", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/AVbfeFEQcSXIarUw7uMK", "", "", "", "", "", "", false],
  ["UWS classes", "Monthly", "", "4x/month", "$40/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/zLN8av7b9b0pYmDUrhbt", "", "", "", "", "", "", false],
  ["UWS classes", "Monthly", "", "8x/month", "$38/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/chFbGNuERgnLl0cMkXSD", "", "", "", "", "", "", false],
  ["UWS classes", "Monthly", "", "12x/month", "$36/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/CqB9CCYriMNxzYgxVGVK", "", "", "", "", "", "", false],
  ["UWS classes", "Monthly", "", "16x/month", "$34/class", "Start membership", "https://app.arketa.co/craftpilates/pricing/checkout/fuXKNzgnMbwHZSn0cakC", "", "", "", "", "", "", false],
  ["Park Slope privates", "", "1 session", "$130/session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/WeGyZDSzU3kcV9T4505f", "", "", "", "", "", "", false],
  ["Park Slope privates", "", "5 sessions", "$120/session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/mrOsiWnQeIZQ1yN3bKxM", "", "", "", "", "", "", false],
  ["Park Slope privates", "", "10 sessions", "$110/session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/TeJKFB2D4JxLb1CKEjFH", "", "", "", "", "", "", false],
  ["Park Slope privates", "Duets", "", "$150/2-person session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/424R85sU1oCiKKAeTfqd", "", "", "", "", "", "", false],
  ["UWS privates", "", "1 session", "$130/session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/FkTOC5yNlCoMc8vfKxkb", "", "", "", "", "", "", false],
  ["UWS privates", "", "5 sessions", "$120/session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/avOj7uPHwEnAaCO41jsd", "", "", "", "", "", "", false],
  ["UWS privates", "", "10 sessions", "$110/session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/Ew5NyTKywKcQC4KfxJwR", "", "", "", "", "", "", false],
  ["UWS privates", "Duets", "", "$150/2-person session", "", "Buy now", "https://app.arketa.co/craftpilates/pricing/checkout/G3ltSmpDxtV4si5ygijo", "", "", "", "", "", "", false],
  ["Sound Bath", "Sound Bath", "", "$50/event", "", "", "", "", "", "", "", "", "", false],
]

const BANNER = [
  ["Message", "Park Slope link", "UWS link", "Starts", "Ends", "Hide"],
  ["New to Craft Pilates? Try 3 reformer classes for $75", "https://app.arketa.co/craftpilates/pricing/checkout/1dGVLpw1NeAd1a45qKeQ", "https://app.arketa.co/craftpilates/pricing/checkout/z8C2Jil0gx6TCpqQA4zq", "", "", false],
]

export const DEFAULT_CONTENT = parseContent(PRICES, BANNER)
