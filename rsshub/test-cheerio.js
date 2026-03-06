const cheerio = require('cheerio');
const fs = require('fs');

async function test() {
  const got = (await import('got')).default;
  const res = await got('https://dailypost.ng/');
  const $ = cheerio.load(res.body);
  const list = $('.mvp-main-blog-in ul li').map((_, item) => {
      const a = $(item).find('a');
      return {
          title: $(item).find('h2').text().trim(),
          link: a.attr('href'),
      };
  }).get();
  console.log("main blog list:", list.slice(0, 3));
  
  const list2 = $('.mvp-blog-story-list li').map((_, item) => {
      const a = $(item).find('a');
      return {
          title: $(item).find('h2').text().trim(),
          link: a.attr('href'),
      };
  }).get();
  console.log("story list:", list2.slice(0, 3));
  
  const res2 = await got('https://dailypost.ng/2026/03/05/fire-razes-five-shops-in-ebonyi-four-year-old-dies-four-hospitalized/');
  const $2 = cheerio.load(res2.body);
  console.log("article content sample:", $2('#mvp-content-main').html().slice(0, 150));
  console.log("article date:", $2('time.post-date').text().trim(), $2('.post-date').text().trim());
  console.log("article author:", $2('.author-name a').text().trim(), $2('.mvp-author-info-name a').text().trim());
}

test().catch(console.error);
