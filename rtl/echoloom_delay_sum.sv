`default_nettype none
module echoloom_delay_sum #(
  parameter integer CHANNELS=8,
  parameter integer SAMPLE_W=16,
  parameter integer FRAC_W=8,
  parameter integer ACC_W=19
)(
  input  wire clk,
  input  wire rst_n,
  input  wire in_valid,
  input  wire [CHANNELS*SAMPLE_W-1:0] in_sample0,
  input  wire [CHANNELS*SAMPLE_W-1:0] in_sample1,
  input  wire [CHANNELS*FRAC_W-1:0] in_fraction,
  output reg out_valid,
  output reg [CHANNELS*SAMPLE_W-1:0] out_interpolated,
  output reg signed [ACC_W-1:0] out_sum,
  output reg out_overflow
);
localparam integer SUM_W=SAMPLE_W+$clog2(CHANNELS)+1;
localparam signed [ACC_W-1:0] ACC_MAX={1'b0,{(ACC_W-1){1'b1}}};
localparam signed [ACC_W-1:0] ACC_MIN={1'b1,{(ACC_W-1){1'b0}}};

function automatic signed [SAMPLE_W-1:0] interpolate;
  input signed [SAMPLE_W-1:0] a;
  input signed [SAMPLE_W-1:0] b;
  input [FRAC_W-1:0] fraction;
  reg signed [FRAC_W+1:0] weight_a;
  reg signed [FRAC_W+1:0] weight_b;
  reg signed [SAMPLE_W+FRAC_W+1:0] product_a;
  reg signed [SAMPLE_W+FRAC_W+1:0] product_b;
  reg signed [SAMPLE_W+FRAC_W+2:0] numerator;
  reg signed [SAMPLE_W+FRAC_W+2:0] magnitude;
  reg signed [SAMPLE_W+FRAC_W+2:0] rounded;
  begin
    weight_a=(1<<FRAC_W)-fraction;
    weight_b=fraction;
    product_a=a*weight_a;
    product_b=b*weight_b;
    numerator=product_a+product_b;
    if(numerator<0) begin
      magnitude=-numerator;
      rounded=-((magnitude+(1<<(FRAC_W-1)))>>>FRAC_W);
    end else begin
      rounded=(numerator+(1<<(FRAC_W-1)))>>>FRAC_W;
    end
    interpolate=rounded[SAMPLE_W-1:0];
  end
endfunction

integer channel;
reg signed [SAMPLE_W-1:0] lane;
reg signed [SUM_W-1:0] full_sum;
reg [CHANNELS*SAMPLE_W-1:0] interpolated_comb;
reg signed [ACC_W-1:0] sum_comb;
reg overflow_comb;
always @* begin
  full_sum={SUM_W{1'b0}};
  interpolated_comb={CHANNELS*SAMPLE_W{1'b0}};
  lane={SAMPLE_W{1'b0}};
  for(channel=0;channel<CHANNELS;channel=channel+1) begin
    lane=interpolate(
      $signed(in_sample0[channel*SAMPLE_W +: SAMPLE_W]),
      $signed(in_sample1[channel*SAMPLE_W +: SAMPLE_W]),
      in_fraction[channel*FRAC_W +: FRAC_W]
    );
    interpolated_comb[channel*SAMPLE_W +: SAMPLE_W]=lane;
    full_sum=full_sum+lane;
  end
  overflow_comb=1'b0;
  if(full_sum>$signed(ACC_MAX)) begin
    sum_comb=ACC_MAX;
    overflow_comb=1'b1;
  end else if(full_sum<$signed(ACC_MIN)) begin
    sum_comb=ACC_MIN;
    overflow_comb=1'b1;
  end else begin
    sum_comb=full_sum[ACC_W-1:0];
  end
end

always @(posedge clk) begin
  if(!rst_n) begin
    out_valid<=1'b0;
    out_interpolated<={CHANNELS*SAMPLE_W{1'b0}};
    out_sum<={ACC_W{1'b0}};
    out_overflow<=1'b0;
  end else begin
    out_valid<=in_valid;
    if(in_valid) begin
      out_interpolated<=interpolated_comb;
      out_sum<=sum_comb;
      out_overflow<=overflow_comb;
    end else begin
      out_interpolated<={CHANNELS*SAMPLE_W{1'b0}};
      out_sum<={ACC_W{1'b0}};
      out_overflow<=1'b0;
    end
  end
end
endmodule
`default_nettype wire
