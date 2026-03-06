import { Route } from '@/types';
import cache from '@/utils/cache';
import ofetch from '@/utils/ofetch';
import * as cheerio from 'cheerio';
import { parseDate } from '@/utils/parse-date';

export const route: Route = {
    path: '/:category?',
    categories: ['traditional-media'],
    example: '/dailypost',
    parameters: { category: 'Category, can be found in URL. For example: `metro` for https://dailypost.ng/metro/, empty for homepage' },
    features: {
        requireConfig: false,
        requirePuppeteer: false,
        antiCrawler: false,
        supportBT: false,
        supportPodcast: false,
        supportScihub: false,
    },
    radar: [
        {
            source: ['dailypost.ng/category/:category', 'dailypost.ng/'],
            target: '/:category?',
        },
    ],
    name: 'News',
    maintainers: ['auto'],
    handler: async (ctx) => {
        const category = ctx.req.param('category') || '';
        const rootUrl = 'https://dailypost.ng';
        const currentUrl = category ? `${rootUrl}/${category}/` : rootUrl;

        const response = await ofetch(currentUrl);
        // @ts-ignore
        const $ = cheerio.load(response);

        // Find all links from the homepage or category page
        let list = $('h2 a, h3 a, a.mvp-feat1-left-wrap, a.mvp-feat1-right-wrap, .mvp-main-blog-in ul li a, .mvp-blog-story-list li a')
            .map((_, item) => {
                return {
                    title: $(item).text().trim() || $(item).find('h2').text().trim() || $(item).find('h3').text().trim(),
                    link: $(item).attr('href'),
                };
            })
            .get();

        // Deduplicate and filter out empty links/titles
        list = list.filter((item, index, self) => 
            item.link && 
            item.link.startsWith('https://dailypost.ng/') && 
            item.title && 
            index === self.findIndex((t) => t.link === item.link)
        ).slice(0, 30); // limit to 30 items

        const items = await Promise.all(
            list.map((item) =>
                cache.tryGet(item.link, async () => {
                    try {
                        const detailResponse = await ofetch(item.link);
                        // @ts-ignore
                        const content = cheerio.load(detailResponse);

                        content('.mvp-related-posts').remove();
                        content('script').remove();
                        content('style').remove();
                        content('.mvp-post-tags').remove();
                        content('.mvp-post-soc-wrap').remove();

                        item.title = content('h1.mvp-post-title').text().trim() || item.title;
                        item.description = content('#mvp-content-main').html() || '';
                        
                        const publishedTime = content('meta[property="article:published_time"]').attr('content');
                        if (publishedTime) {
                            item.pubDate = parseDate(publishedTime);
                        }
                        
                        item.author = content('.mvp-author-info-name a').text().trim() || content('.author-name').text().trim() || 'Daily Post';
                    } catch (e) {
                        // ignore errors for individual articles to avoid breaking the whole feed
                    }
                    return item;
                })
            )
        );

        return {
            title: $('title').text() || `Daily Post Nigeria${category ? ` - ${category}` : ''}`,
            link: currentUrl,
            item: items as any,
        };
    },
};
