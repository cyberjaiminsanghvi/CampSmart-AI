export const setSEO = ({ title, description, schema }) => {
    document.title = title ? `${title} | CampSmart` : "CampSmart - The Ultimate Camping eCommerce & Guide";
    
    let metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
        metaDescription.setAttribute('content', description || "Discover the best camping gear on CampSmart.");
    } else {
        metaDescription = document.createElement('meta');
        metaDescription.name = "description";
        metaDescription.content = description || "Discover the best camping gear on CampSmart.";
        document.head.appendChild(metaDescription);
    }
    
    // JSON-LD Schema
    let script = document.getElementById('seo-schema');
    if (script) {
        script.remove();
    }
    
    if (schema) {
        script = document.createElement('script');
        script.id = 'seo-schema';
        script.type = 'application/ld+json';
        script.innerHTML = JSON.stringify(schema);
        document.head.appendChild(script);
    }
};
