var cellSelected = null

var cellColors = {
    "HEK293T": "#4477AA",
    "MCF10A": "#EE7733",
    "MDA-MB-231": "#228833",
    "U87": "#AA3377"
}

d3.csv("summary.csv").then(function(rawData){

    var data = d3.rollups(rawData,
        function(d){
            return d3.sum(d, function(row){ return +row.tracks; })
        },
        function(d){ return d.cell_line; }
    ).map(function(d){
        return {cellLine: d[0], tracks: d[1]}
    })

    data.sort(function(a,b){ return a.tracks - b.tracks; })

    var dimensions = ({
        width: 760,
        height: 340,
        margin: {
            top: 48,
            right: 65,
            bottom: 55,
            left: 120
        }
    })

    var svg = d3.select("#barchart")
        .attr("viewBox", `0 0 ${dimensions.width} ${dimensions.height}`)

    dimensions.boundedWidth = dimensions.width - dimensions.margin.right - dimensions.margin.left
    dimensions.boundedHeight = dimensions.height - dimensions.margin.top - dimensions.margin.bottom

    var xScale = d3.scaleLinear()
        .domain([0, d3.max(data, function(d){ return d.tracks; })])
        .range([0, dimensions.boundedWidth])
        .nice()

    var yScale = d3.scaleBand()
        .domain(data.map(function(d){ return d.cellLine; }))
        .range([0, dimensions.boundedHeight])
        .padding(0.45)

    var bounds = svg.append("g")
        .style("transform", `translate(${dimensions.margin.left}px, ${dimensions.margin.top}px)`)

    var text = svg.append("text")
        .attr("id", "topbartext")
        .attr("x", dimensions.margin.left)
        .attr("y", 25)
        .attr("font-family", "sans-serif")
        .attr("font-size", 14)
        .text("Selected: All cell lines")

    // Grid lines
    bounds.append("g")
        .attr("transform", `translate(0, ${dimensions.boundedHeight})`)
        .call(d3.axisBottom(xScale).ticks(6)
            .tickSize(-dimensions.boundedHeight).tickFormat(""))
        .call(function(g){ g.select(".domain").remove(); })
        .call(function(g){ g.selectAll("line").attr("stroke", "#e2e5e8"); })

    var bars = bounds
        .selectAll(".bar")
        .data(data)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", 0)
        .attr("y", function(d){ return yScale(d.cellLine); })
        .attr("width", function(d){ return xScale(d.tracks); })
        .attr("height", yScale.bandwidth())
        .attr("fill", function(d){ return cellColors[d.cellLine] || "#888"; })
        .style("cursor", "pointer")
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("aria-pressed", "false")
        .attr("aria-label", function(d){
            return d.cellLine + ": " + d.tracks + " tracks";
        })

    var labels = bounds
        .selectAll(".value-label")
        .data(data)
        .enter()
        .append("text")
        .attr("class", "value-label")
        .attr("x", function(d){ return xScale(d.tracks) + 8; })
        .attr("y", function(d){ return yScale(d.cellLine) + yScale.bandwidth()/2; })
        .attr("dominant-baseline", "middle")
        .attr("font-size", 12)
        .attr("pointer-events", "none")
        .text(function(d){ return d3.format(",d")(d.tracks); })

    var xAxis = d3.axisBottom(xScale)
        .ticks(6)
        .tickFormat(d3.format(",d"))
        .tickSizeOuter(0)

    bounds.append("g")
        .attr("transform", `translate(0, ${dimensions.boundedHeight})`)
        .call(xAxis)
        .attr("font-size", 12)

    var yAxis = d3.axisLeft(yScale)
        .tickSizeOuter(0)

    bounds.append("g")
        .call(yAxis)
        .attr("font-size", 12)

    bounds.append("text")
        .attr("x", dimensions.boundedWidth/2)
        .attr("y", dimensions.boundedHeight + 42)
        .attr("text-anchor", "middle")
        .attr("font-size", 13)
        .text("Number of Tracks")

    // Mouse interactions
    bars.on("mouseover focus", function(event,d){
        d3.select(this)
            .attr("stroke", "black")
            .attr("stroke-width", 2)

        text.text(d.cellLine + ": " + d3.format(",d")(d.tracks) + " tracks")
    })

    bars.on("mouseout blur", function(){
        d3.select(this).attr("stroke", "none")

        text.text("Selected: " + (cellSelected || "All cell lines"))
    })

    bars.on("click", function(event,d){
        selectCellLine(d.cellLine)
    })

    bars.on("keydown", function(event,d){
        if(event.key === "Enter" || event.key === " "){
            event.preventDefault()
            selectCellLine(d.cellLine)
        }
    })

    d3.select("#reset").on("click", function(){
        cellSelected = null
        updateSelection()
    })

    function selectCellLine(cellLine){
        if(cellSelected === cellLine){
            cellSelected = null
        } else {
            cellSelected = cellLine
        }

        updateSelection()
    }

    function updateSelection(){

        bars.attr("aria-pressed", function(d){
            return d.cellLine === cellSelected;
        })

        bars.transition()
            .duration(200)
            .attr("opacity", function(d){
                if(cellSelected === null || d.cellLine === cellSelected){
                    return 1;
                }
                return 0.2;
            })

        labels.attr("opacity", function(d){
            if(cellSelected === null || d.cellLine === cellSelected){
                return 1;
            }
            return 0.35;
        })


        document.dispatchEvent(new CustomEvent("cellLineChanged", {
            detail: cellSelected
        }))
    }

}).catch(function(error){
    d3.select("#status").text("Could not load summary.csv.")
    console.error(error)
})