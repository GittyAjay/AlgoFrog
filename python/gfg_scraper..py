# gfg_scraper.py
# Python 3.9+
# Requirements: requests, beautifulsoup4, pandas, gspread, oauth2client
# pip install requests beautifulsoup4 pandas gspread oauth2client

import time
import csv
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin
import pandas as pd
from datetime import datetime

BASE = "https://www.geeksforgeeks.org"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; AjayScraper/1.0; +https://example.com/bot)"
}

def parse_problem_card(card):
    # card: BeautifulSoup tag for a problem post in listing
    a = card.find("a")
    title = a.text.strip() if a else None
    url = urljoin(BASE, a['href']) if a and a.get('href') else None
    # attempt to find tags/difficulty from card, fallback later by visiting the page
    snippet = card.get_text(separator=" ", strip=True)[:300]
    return {"title": title, "url": url, "statement_snippet": snippet}

def scrape_listing_page(listing_url):
    r = requests.get(listing_url, headers=HEADERS, timeout=15)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    posts = soup.select("article")  # GfG uses article for posts; refine if needed
    items = []
    for p in posts:
        item = parse_problem_card(p)
        if item['url']:
            items.append(item)
    return items

def scrape_problem_details(url):
    # visit single problem page to get difficulty, tags
    try:
        r = requests.get(url, headers=HEADERS, timeout=15)
        r.raise_for_status()
        soup = BeautifulSoup(r.text, "html.parser")
        # Title
        h1 = soup.find("h1")
        title = h1.text.strip() if h1 else None
        # Try to find tags (GfG often lists "Topic" links)
        tags = [a.text.strip() for a in soup.select(".entry-content a")][:10]  # heuristic
        # Difficulty not always present - GfG sometimes uses labels in text
        # Snippet: first paragraph in article
        first_p = soup.select_one(".entry-content p")
        snippet = first_p.text.strip()[:500] if first_p else ""
        return {"title": title, "tags": ",".join(tags), "statement_snippet": snippet}
    except Exception as e:
        print("detail scrape failed", url, e)
        return {"title": None, "tags": "", "statement_snippet": ""}

def main():
    # Example listing URL: change to target listing (practice, algorithms tag pages, etc.)
    listing_urls = [
        "https://www.geeksforgeeks.org/fundamentals-of-algorithms/",  # example
        # add more listing pages or pagination here
    ]

    results = []
    for lu in listing_urls:
        print("Scraping listing:", lu)
        items = scrape_listing_page(lu)
        for it in items:
            time.sleep(1.0)  # polite pause
            details = scrape_problem_details(it['url'])
            row = {
                "source": "GeeksforGeeks",
                "problem_id": None,
                "title": details.get("title") or it.get("title"),
                "url": it.get("url"),
                "difficulty": "",
                "tags": details.get("tags", ""),
                "companies": "",
                "acceptance": "",
                "likes": "",
                "statement_snippet": details.get("statement_snippet") or it.get("statement_snippet"),
                "full_statement_url_or_pdf": it.get("url"),
                "last_updated": datetime.utcnow().isoformat(),
                "notes": ""
            }
            results.append(row)

    df = pd.DataFrame(results)
    csv_name = "gfg_problems_sample.csv"
    df.to_csv(csv_name, index=False)
    print("Saved CSV:", csv_name)

if __name__ == "__main__":
    main()
